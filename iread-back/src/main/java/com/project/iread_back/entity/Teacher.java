package com.project.iread_back.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * Docente: único usuario con cuenta en iRead.
 * El estado solo cambia mediante sus métodos de negocio (no hay setters públicos).
 */
@Entity
@Table(name = "teacher")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Teacher {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false, length = 50)
    private String surname;

    @Column(nullable = false, unique = true, length = 100)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    /** Institución donde enseña; null si es independiente o aún no la indicó. */
    @Column(length = 120)
    private String institution;

    @Column(nullable = false)
    private boolean independent;

    /** Foto de perfil: un archivo subido por el propio docente (null si no tiene). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "photo_media_id")
    private MediaFile photo;

    @Column(name = "terms_accepted_at", nullable = false)
    private Instant termsAcceptedAt;

    @Column(nullable = false)
    private boolean newsletter;

    @Column(nullable = false)
    private boolean enabled;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_id", nullable = false)
    private Role role;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Alta de un docente que aceptó los términos; queda deshabilitado hasta confirmar su correo. */
    public static Teacher register(String name, String surname, String email, String passwordHash,
                                   boolean newsletter, Role role) {
        Teacher teacher = new Teacher();
        teacher.name = name;
        teacher.surname = surname;
        teacher.email = email;
        teacher.passwordHash = passwordHash;
        teacher.newsletter = newsletter;
        teacher.role = role;
        teacher.termsAcceptedAt = Instant.now();
        teacher.enabled = false;
        return teacher;
    }

    /** Actualiza el perfil; un docente independiente no tiene institución. */
    public void updateProfile(String name, String surname, String institution, boolean independent,
                              MediaFile photo, boolean newsletter) {
        this.name = name;
        this.surname = surname;
        this.independent = independent;
        this.institution = independent ? null : institution;
        this.photo = photo;
        this.newsletter = newsletter;
    }

    public void enable() {
        this.enabled = true;
    }

    public String getFullName() {
        return name + " " + surname;
    }
}
