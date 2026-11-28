package com.chatlocal.chatlocal.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.chatlocal.chatlocal.dto.ConversationDto;
import com.chatlocal.chatlocal.dto.PageMessagesDto;
import com.chatlocal.chatlocal.entity.Conversation;
import com.chatlocal.chatlocal.entity.Message;
import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.repository.ConversationRepository;
import com.chatlocal.chatlocal.repository.JeuDeDonnees;
import com.chatlocal.chatlocal.repository.MessageRepository;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;

/** Chaque test est annulé à la fin (rollback) : la base de test reste propre. */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Import(ConversationService.class)
class ConversationServiceTest {

    @Autowired ConversationService service;
    @Autowired UtilisateurRepository utilisateurs;
    @Autowired ConversationRepository conversations;
    @Autowired MessageRepository messages;
    JeuDeDonnees d;

    @BeforeEach
    void preparer() { d = new JeuDeDonnees(utilisateurs); }

    private void ajouterMessage(Long conversationId, String contenu) {
        Conversation c = conversations.findById(conversationId).orElseThrow();
        messages.save(new Message(UUID.randomUUID().toString(), c, d.alice, contenu, null));
    }

    private void verifierErreur(Runnable action, HttpStatus attendu) {
        assertThatThrownBy(action::run)
            .isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getStatus()).isEqualTo(attendu));
    }

    @Test
    void creeLaConversationPuisLaRetrouveDansLesDeuxSens() {
        var premiere = service.creerOuRetrouver(d.alice.getId(), d.bob.getId());
        assertThat(premiere.creee()).isTrue();
        assertThat(premiere.conversation().interlocuteur().id()).isEqualTo(d.bob.getId());
        assertThat(premiere.conversation().dernierMessage()).isNull();

        var seconde = service.creerOuRetrouver(d.alice.getId(), d.bob.getId());
        assertThat(seconde.creee()).isFalse();
        assertThat(seconde.conversation().id()).isEqualTo(premiere.conversation().id());

        var depuisBob = service.creerOuRetrouver(d.bob.getId(), d.alice.getId());
        assertThat(depuisBob.creee()).isFalse();
        assertThat(depuisBob.conversation().id()).isEqualTo(premiere.conversation().id());
        assertThat(depuisBob.conversation().interlocuteur().id()).isEqualTo(d.alice.getId());
    }

    @Test
    void refuseUneConversationAvecSoiMeme() {
        verifierErreur(() -> service.creerOuRetrouver(d.alice.getId(), d.alice.getId()),
            HttpStatus.BAD_REQUEST);
    }

    @Test
    void refuseUnDestinataireInexistant() {
        verifierErreur(() -> service.creerOuRetrouver(d.alice.getId(), 999999L),
            HttpStatus.NOT_FOUND);
    }

    @Test
    void listeLaPlusRecenteEnPremierAvecLeDernierMessage() {
        ConversationDto avecBob = service.creerOuRetrouver(d.alice.getId(), d.bob.getId()).conversation();
        ConversationDto avecProf = service.creerOuRetrouver(d.alice.getId(), d.prof.getId()).conversation();

        // dates fixées à la main pour que l'ordre soit certain
        Conversation cb = conversations.findById(avecBob.id()).orElseThrow();
        Conversation cp = conversations.findById(avecProf.id()).orElseThrow();
        cb.setDateDerniereActivite(LocalDateTime.now().minusHours(2));
        cp.setDateDerniereActivite(LocalDateTime.now().minusHours(1));
        conversations.flush();

        ajouterMessage(avecBob.id(), "premier");
        ajouterMessage(avecBob.id(), "dernier");

        List<ConversationDto> liste = service.lister(d.alice.getId());
        assertThat(liste).extracting(c -> c.interlocuteur().id())
            .containsExactly(d.prof.getId(), d.bob.getId());
        assertThat(liste.get(0).dernierMessage()).isNull();
        assertThat(liste.get(1).dernierMessage().contenu()).isEqualTo("dernier");
        assertThat(service.lister(d.admin.getId())).isEmpty();
    }

    @Test
    void historiqueDuPlusRecentAuPlusAncienParPages() {
        Long id = service.creerOuRetrouver(d.alice.getId(), d.bob.getId()).conversation().id();
        for (int i = 1; i <= 3; i++) ajouterMessage(id, "msg " + i);

        PageMessagesDto p0 = service.historique(d.bob.getId(), id, 0, 2);
        assertThat(p0.total()).isEqualTo(3);
        assertThat(p0.page()).isEqualTo(0);
        assertThat(p0.size()).isEqualTo(2);
        assertThat(p0.messages()).extracting(m -> m.contenu()).containsExactly("msg 3", "msg 2");
        assertThat(p0.messages().get(0).conversationId()).isEqualTo(id);
        assertThat(p0.messages().get(0).auteurId()).isEqualTo(d.alice.getId());

        PageMessagesDto p1 = service.historique(d.bob.getId(), id, 1, 2);
        assertThat(p1.messages()).extracting(m -> m.contenu()).containsExactly("msg 1");
    }

    @Test
    void historiqueInterditAUnNonParticipant() {
        Long id = service.creerOuRetrouver(d.alice.getId(), d.bob.getId()).conversation().id();
        verifierErreur(() -> service.historique(d.prof.getId(), id, 0, 50), HttpStatus.FORBIDDEN);
    }

    @Test
    void historiqueDUneConversationInexistante() {
        verifierErreur(() -> service.historique(d.alice.getId(), 999999L, 0, 50), HttpStatus.NOT_FOUND);
    }

    @Test
    void refuseDesParametresDePaginationInvalides() {
        Long id = service.creerOuRetrouver(d.alice.getId(), d.bob.getId()).conversation().id();
        verifierErreur(() -> service.historique(d.alice.getId(), id, -1, 50), HttpStatus.BAD_REQUEST);
        verifierErreur(() -> service.historique(d.alice.getId(), id, 0, 0), HttpStatus.BAD_REQUEST);
        verifierErreur(() -> service.historique(d.alice.getId(), id, 0, 101), HttpStatus.BAD_REQUEST);
    }
}
