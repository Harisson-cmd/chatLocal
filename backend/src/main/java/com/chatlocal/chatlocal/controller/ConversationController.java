package com.chatlocal.chatlocal.controller;

import com.chatlocal.chatlocal.dto.ConversationDto;
import com.chatlocal.chatlocal.dto.CreerConversationRequest;
import com.chatlocal.chatlocal.dto.PageMessagesDto;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.service.ConversationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/conversations")
public class ConversationController {

    private final ConversationService conversationService;

    public ConversationController(ConversationService conversationService) {
        this.conversationService = conversationService;
    }

    @PostMapping
    public ResponseEntity<ConversationDto> creer(@Valid @RequestBody CreerConversationRequest req) {
        ConversationService.Resultat r =
                conversationService.creerOuRetrouver(courantId(), req.destinataireId());
        HttpStatus status = r.creee() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(r.conversation());
    }

    @GetMapping
    public List<ConversationDto> lister() {
        return conversationService.lister(courantId());
    }

    @GetMapping("/{id}/messages")
    public PageMessagesDto messages(@PathVariable Long id,
                                    @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "50") int size) {
        return conversationService.historique(courantId(), id, page, size);
    }

    /**
     * TEMPORAIRE : à remplacer par courant() de Lélie (JwtService / filtre)
     * dès que sa PR est fusionnée.
     */
    private Long courantId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Utilisateur u)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Jeton absent ou invalide");
        }
        return u.getId();
    }
}
