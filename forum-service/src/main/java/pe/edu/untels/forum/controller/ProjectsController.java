package pe.edu.untels.forum.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import pe.edu.untels.forum.service.AcademicAccess;
import pe.edu.untels.forum.service.ForumAccess;

@RestController
@RequestMapping("/api/v1/academic/projects")
public class ProjectsController {
    private final AcademicAccess access;
    private final JdbcTemplate db;

    public ProjectsController(AcademicAccess access, JdbcTemplate db) {
        this.access = access;
        this.db = db;
    }

    public record Project(@NotBlank @Size(max=150) String title, @NotBlank @Size(max=1500) String purpose,
                          @NotBlank @Size(max=500) String profiles, @NotBlank @Size(max=500) String conditions) {}
    public record Application(@NotBlank @Size(max=600) String message) {}

    @GetMapping
    public List<Map<String, Object>> projects(@RequestParam(defaultValue="false") boolean closed,
            @RequestHeader(value="Authorization", required=false) String header) {
        Long user = header == null ? null : access.user(header).id();
        return db.queryForList("""
                select p.id,p.owner_name,p.title,p.purpose,p.profiles,p.conditions,p.created_at,p.closed_at,
                       coalesce(p.owner_id=?, false) as mine, a.applicant_id is not null as applied
                from project_calls p left join project_applications a on a.project_id=p.id and a.applicant_id=?
                where (p.closed_at is not null)=? order by p.created_at desc,p.id desc
                """, user, user, closed);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public long publish(@Valid @RequestBody Project project,
            @RequestHeader(value="Authorization", required=false) String header) {
        var owner = access.user(header);
        return db.queryForObject("""
                insert into project_calls(owner_id,owner_name,title,purpose,profiles,conditions)
                values (?,?,?,?,?,?) returning id
                """, Long.class, owner.id(), owner.fullName(), project.title().strip(), project.purpose().strip(),
                project.profiles().strip(), project.conditions().strip());
    }

    @PutMapping("/{id}/close")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void close(@PathVariable long id, @RequestHeader(value="Authorization", required=false) String header) {
        AcademicAccess.changed(db.update("update project_calls set closed_at=now() where id=? and owner_id=? and closed_at is null",
                id, access.user(header).id()));
    }

    @PostMapping("/{id}/applications")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Long> apply(@PathVariable long id, @RequestBody @Valid Application proposal,
            @RequestHeader(value="Authorization", required=false) String header) {
        var user = access.user(header);
        long owner = AcademicAccess.requiredId(db.queryForList(
                "select owner_id from project_calls where id=? and closed_at is null for share", Long.class, id));
        if (user.id() == owner) throw new ResponseStatusException(HttpStatus.CONFLICT);
        db.update("""
                insert into project_applications(project_id,applicant_id,applicant_name,message)
                values (?,?,?,?)
                """, id, user.id(), user.fullName(), proposal.message().strip());
        return Map.of("projectId", id);
    }

    @GetMapping("/{id}/applications")
    public List<Map<String, Object>> applications(@PathVariable long id,
            @RequestHeader(value="Authorization", required=false) String header) {
        var user = access.user(header);
        var owner = AcademicAccess.requiredId(db.queryForList("select owner_id from project_calls where id=?", Long.class, id));
        ForumAccess.requireOwner(owner, user.id());
        return db.queryForList("""
                select applicant_id,applicant_name,message,applied_at from project_applications
                where project_id=? order by applied_at desc,applicant_id
                """, id);
    }
}
