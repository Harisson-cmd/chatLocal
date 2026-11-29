package com.chatlocal.chatlocal.service;

import com.chatlocal.chatlocal.entity.Conversation;
import com.chatlocal.chatlocal.repository.ConversationRepository;
import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/**
 * Test de charge : tourne seulement si la variable CHARGE=1 est définie,
 * sur la base chatlocal_charge (300 utilisateurs, 1485 conversations, 50 000 messages).
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
@Import(ConversationService.class)
@EnabledIfEnvironmentVariable(named = "CHARGE", matches = "1")
class ChargeTest {

    @Autowired ConversationService service;
    @Autowired ConversationRepository conversations;
    @Autowired EntityManager em;

    @Test
    void mesurerLesTempsDeReponse() {
        // échauffement (le premier appel est toujours plus lent)
        for (long u = 1; u <= 20; u++) service.lister(u);

        List<Long> liste = new ArrayList<>();
        for (long u = 1; u <= 300; u++) {
            em.clear();
            long debut = System.nanoTime();
            service.lister(u);
            liste.add((System.nanoTime() - debut) / 1000);
        }
        afficher("GET /api/conversations (300 utilisateurs)", liste);

        List<Long> historique = new ArrayList<>();
        for (long c = 1; c <= 1485; c += 5) {
            em.clear();
            Conversation conv = conversations.findById(c).orElseThrow();
            Long uid = conv.getParticipants().iterator().next().getId();
            em.clear();
            long debut = System.nanoTime();
            service.historique(uid, c, 0, 50);
            historique.add((System.nanoTime() - debut) / 1000);
        }
        afficher("GET /api/conversations/{id}/messages (297 conversations)", historique);
    }

    private void afficher(String nom, List<Long> micros) {
        Collections.sort(micros);
        double moyenne = micros.stream().mapToLong(Long::longValue).sum() / (double) micros.size() / 1000.0;
        double p95 = micros.get((int) (micros.size() * 0.95)) / 1000.0;
        double max = micros.get(micros.size() - 1) / 1000.0;
        System.out.printf("RESULTAT %s : moyenne %.1f ms, p95 %.1f ms, max %.1f ms (%d appels)%n",
            nom, moyenne, p95, max, micros.size());
    }
}
