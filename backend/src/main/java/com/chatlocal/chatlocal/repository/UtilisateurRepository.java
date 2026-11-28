package com.chatlocal.chatlocal.repository;

import com.chatlocal.chatlocal.entity.Utilisateur;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UtilisateurRepository extends JpaRepository<Utilisateur, Long> {

    boolean existsByIdentifiant(String identifiant);

    Optional<Utilisateur> findByIdentifiant(String identifiant);

    /** Les autres utilisateurs actifs dont le nom contient q (q vide = tous), triés par nom. */
    @Query("select u from Utilisateur u "
         + "where u.statut = com.chatlocal.chatlocal.entity.StatutCompte.ACTIF "
         + "and u.id <> :moi "
         + "and lower(u.nom) like lower(concat('%', :q, '%')) "
         + "order by u.nom")
    List<Utilisateur> autresActifs(@Param("moi") Long moi, @Param("q") String q);
}