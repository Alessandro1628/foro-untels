package pe.edu.untels.forum.controller;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import pe.edu.untels.forum.service.AcademicAccess;
import pe.edu.untels.forum.service.ForumAccess;

@RestController
@RequestMapping("/api/v1/academic")
public class ParticipationController {
    private final AcademicAccess access;
    private final JdbcTemplate db;

    public ParticipationController(AcademicAccess access, JdbcTemplate db) {
        this.access = access;
        this.db = db;
    }

    // Derive one notification per visible comment. Removing content also hides its notification.
    private static final String REPLIES = """
            from comments c join posts p on p.id=c.post_id
            left join reply_reads r on r.comment_id=c.id
            where p.author_id=? and c.author_id<>p.author_id
            and p.status='PUBLISHED' and p.withdrawn_at is null and p.moderated_at is null
            and c.status='PUBLISHED' and c.withdrawn_at is null and c.moderated_at is null
            """;

    @GetMapping("/notifications")
    public List<Map<String, Object>> notifications(
            @RequestHeader(value = "Authorization", required = false) String header) {
        return db.queryForList("""
                select c.id,p.id as post_id,p.title,left(c.content,160) as excerpt,
                       c.created_at,r.read_at is null as unread
                """ + REPLIES + " order by unread desc,c.created_at desc,c.id desc", access.user(header).id());
    }

    @PutMapping("/notifications/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@PathVariable long id, @RequestHeader(value = "Authorization", required = false) String header) {
        if (db.queryForList("select c.id " + REPLIES + " and c.id=?", Long.class, access.user(header).id(), id).isEmpty())
            throw ForumAccess.missing();
        db.update("insert into reply_reads(comment_id) values (?) on conflict do nothing", id);
    }

    @GetMapping("/participation")
    public Map<String, Object> counts(@RequestHeader(value = "Authorization", required = false) String header) {
        var id = access.user(header).id();
        return db.queryForMap("""
                select (select count(*) from posts where author_id=? and status='PUBLISHED'
                        and withdrawn_at is null and moderated_at is null) as posts,
                       (select count(*) from comments c join posts p on p.id=c.post_id
                        where c.author_id=? and c.status='PUBLISHED' and c.withdrawn_at is null
                        and c.moderated_at is null and p.moderated_at is null and p.status='PUBLISHED') as comments
                """, id, id);
    }
}
