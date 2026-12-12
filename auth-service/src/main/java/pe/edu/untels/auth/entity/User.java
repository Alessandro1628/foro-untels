package pe.edu.untels.auth.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "users", schema = "public")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "email", nullable = false, length = 255)
    private String email;

    @Column(updatable = false, name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(updatable = false, name = "role", nullable = false, length = 20)
    private String role = "USER";

    @Column(updatable = false, name = "enabled", nullable = false)
    private Boolean enabled = true;

    @Column(
            name = "created_at",
            nullable = false,
            insertable = false,
            updatable = false
    )
    private OffsetDateTime createdAt;

    @Column(name = "institutional_verified", insertable = false, updatable = false)
    private boolean institutionalVerified;

    public String institutionalBadge() {
        if (!institutionalVerified || !email.endsWith("@untels.edu.pe")) return null;
        return email.matches("[0-9]+@untels[.]edu[.]pe") ? "Alumno UNTELS" : "Correo UNTELS verificado";
    }

    public User() {
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public Boolean getEnabled() {
        return enabled;
    }

    public void setEnabled(Boolean enabled) {
        this.enabled = enabled;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    @Column(name = "academic_program", length = 120)
    private String academicProgram;
    @Column(length = 500)
    private String biography;

    public String getAcademicProgram() { return academicProgram; }
    @Column(updatable = false, name = "session_version")
    private int sessionVersion;
    public int getSessionVersion() { return sessionVersion; }

    public String getBiography() { return biography; }
    public void setAcademicProgram(String value) { academicProgram = value; }
    public void setBiography(String value) { biography = value; }

}
