package pe.edu.untels.forum.client;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import pe.edu.untels.forum.client.BooksClient.Book;

@Component
class OpenLibraryClient {
    record Work(String key, String title, List<String> author_name) {
        Book book() {
            if (key == null || !key.matches("/works/OL[0-9]{1,18}W") || title == null || title.isBlank())
                return null;
            return new Book("ol_" + key.substring("/works/".length()), title,
                    author_name == null ? List.of() : author_name, null);
        }
    }
    record Results(List<Work> docs) {}
    record Cached(Instant expires, List<Book> books) {}

    private final RestClient client;
    private final LinkedHashMap<String, Cached> recent = new LinkedHashMap<>();
    private Instant nextRequest = Instant.MIN;

    OpenLibraryClient(@Value("${openlibrary.base-url:https://openlibrary.org}") String base) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(4));
        factory.setReadTimeout(Duration.ofSeconds(8));
        client = RestClient.builder().baseUrl(base).requestFactory(factory)
                .defaultHeader("User-Agent", "ForoUNTELS/1.0 (+https://foro-untels.vercel.app/)")
                .build();
    }

    // Only cache public bibliographic results. Google is still queried first.
    private synchronized void reserveRequest() {
        Instant now = Instant.now();
        if (now.isBefore(nextRequest))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Espera un segundo y vuelve a buscar");
        nextRequest = now.plusSeconds(1);
    }

    List<Book> search(String term) {
        synchronized (recent) {
            Cached cached = recent.get(term);
            if (cached != null && cached.expires().isAfter(Instant.now())) return cached.books();
        }
        reserveRequest();
        try {
            Results result = client.get().uri(b -> b.path("/search.json").queryParam("q", "{term}")
                    .queryParam("limit", 8).queryParam("fields", "key,title,author_name")
                    .build(term)).retrieve().body(Results.class);
            if (result == null || result.docs() == null) throw BooksClient.unavailable();
            List<Book> books = result.docs().stream().filter(Objects::nonNull)
                    .map(Work::book).filter(Objects::nonNull).limit(8).toList();
            synchronized (recent) {
                if (recent.size() >= 128) recent.pollFirstEntry();
                recent.put(term, new Cached(Instant.now().plusSeconds(600), books));
            }
            return books;
        } catch (RestClientException e) {
            throw BooksClient.unavailable();
        }
    }

    Book resolve(String id) {
        // Validate the selection against server-side data, never a title sent by the browser.
        synchronized (recent) {
            for (Cached entry : recent.values()) {
                if (entry.expires().isAfter(Instant.now()))
                    for (Book book : entry.books()) if (book.id().equals(id)) return book;
            }
        }
        reserveRequest();
        try {
            Work work = client.get().uri("/works/{id}.json", id.substring(3)).retrieve().body(Work.class);
            Book book = work == null ? null : work.book();
            if (book == null || !id.equals(book.id())) throw BooksClient.unavailable();
            return book;
        } catch (HttpClientErrorException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Referencia bibliográfica desconocida");
        } catch (RestClientException e) {
            throw BooksClient.unavailable();
        }
    }
}
