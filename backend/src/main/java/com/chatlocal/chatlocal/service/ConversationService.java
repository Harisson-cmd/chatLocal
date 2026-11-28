package com.chatlocal.chatlocal.service;

import com.chatlocal.chatlocal.dto.ConversationDto;
import com.chatlocal.chatlocal.dto.InterlocuteurDto;
import com.chatlocal.chatlocal.dto.MessageDto;
import com.chatlocal.chatlocal.dto.PageMessagesDto;
import com.chatlocal.chatlocal.entity.Conversation;
import com.chatlocal.chatlocal.entity.ConversationPrivee;
import com.chatlocal.chatlocal.entity.Message;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.repository.ConversationRepository;
import com.chatlocal.chatlocal.repository.MessageRepository;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final UtilisateurRepository utilisateurRepository;

    public ConversationService(ConversationRepository conversationRepository,
                               MessageRepository messageRepository,
                               UtilisateurRepository utilisateurRepository) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.utilisateurRepository = utilisateurRepository;
    }

    /** Résultat de la création : "creee" vaut true (201) ou false (200, déjà existante). */
    public record Resultat(ConversationDto conversation, boolean creee) {
    }

    @Transactional
    public Resultat creerOuRetrouver(Long courantId, Long destinataireId) {
        if (courantId.equals(destinataireId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Impossible de créer une conversation avec soi-même");
        }
        Utilisateur moi = utilisateurRepository.findById(courantId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Utilisateur introuvable"));
        Utilisateur lui = utilisateurRepository.findById(destinataireId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Destinataire introuvable"));

        String cle = ConversationPrivee.cle(courantId, destinataireId);
        Optional<ConversationPrivee> existante = conversationRepository.findByClePrivee(cle);
        if (existante.isPresent()) {
            return new Resultat(versDto(existante.get(), courantId), false);
        }
        ConversationPrivee nouvelle = conversationRepository.save(new ConversationPrivee(moi, lui));
        return new Resultat(versDto(nouvelle, courantId), true);
    }

    @Transactional(readOnly = true)
    public List<ConversationDto> lister(Long courantId) {
        return conversationRepository.toutesDe(courantId).stream()
                .map(c -> versDto(c, courantId))
                .toList();
    }

    @Transactional(readOnly = true)
    public PageMessagesDto historique(Long courantId, Long conversationId, int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "page doit être >= 0 et size entre 1 et 100");
        }
        Conversation c = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Conversation introuvable"));
        boolean participe = c.getParticipants().stream().anyMatch(p -> p.getId().equals(courantId));
        if (!participe) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Vous ne participez pas à cette conversation");
        }
        Page<Message> resultat = messageRepository
                .findByConversationIdOrderByIdDesc(conversationId, PageRequest.of(page, size));
        List<MessageDto> messages = resultat.getContent().stream().map(MessageDto::from).toList();
        return new PageMessagesDto(page, size, resultat.getTotalElements(), messages);
    }

    private ConversationDto versDto(Conversation c, Long courantId) {
        InterlocuteurDto interlocuteur = c.getParticipants().stream()
                .filter(p -> !p.getId().equals(courantId))
                .findFirst()
                .map(p -> new InterlocuteurDto(p.getId(), p.getNom()))
                .orElse(null);
        MessageDto dernier = messageRepository.findFirstByConversationIdOrderByIdDesc(c.getId())
                .map(MessageDto::from)
                .orElse(null);
        return new ConversationDto(c.getId(), c.getDateCreation(), interlocuteur, dernier);
    }
}
