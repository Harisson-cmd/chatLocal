package com.chatlocal.chatlocal.repository;

import com.chatlocal.chatlocal.entity.Message;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MessageRepository extends JpaRepository<Message, Long> {

    /** Historique du plus récent au plus ancien (page 0 = les derniers messages). */
    Page<Message> findByConversationIdOrderByIdDesc(Long conversationId, Pageable page);

    /** Dernier message d'une conversation (pour la liste des conversations). */
    Optional<Message> findFirstByConversationIdOrderByIdDesc(Long conversationId);

    /** Sert à ignorer un message renvoyé deux fois. */
    Optional<Message> findByIdClient(String idClient);

    boolean existsByIdClient(String idClient);

        /** Messages des autres dans les conversations de l'utilisateur, plus récents que dernierId, du plus ancien au plus récent. */
    @Query("select m from Message m "
         + "where m.id > :dernierId and m.auteur.id <> :uid "
         + "and m.conversation.id in (select c.id from Conversation c join c.participants p where p.id = :uid) "
         + "order by m.id asc")
    List<Message> manquesPour(@Param("uid") Long utilisateurId, @Param("dernierId") long dernierId, Pageable page);
}
