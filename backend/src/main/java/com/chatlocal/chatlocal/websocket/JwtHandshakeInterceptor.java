package com.chatlocal.chatlocal.websocket;

import com.chatlocal.chatlocal.entity.StatutCompte;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import com.chatlocal.chatlocal.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Map;

/** Vérifie le jeton passé dans l'adresse : /ws?token=...&dernierId=... */
@Component
public class JwtHandshakeInterceptor implements HandshakeInterceptor {

    private static final Logger log = LoggerFactory.getLogger(JwtHandshakeInterceptor.class);

    private final JwtService jwtService;
    private final UtilisateurRepository utilisateurs;

    public JwtHandshakeInterceptor(JwtService jwtService, UtilisateurRepository utilisateurs) {
        this.jwtService = jwtService;
        this.utilisateurs = utilisateurs;
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler wsHandler, Map<String, Object> attributes) {
        var params = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams();
        String token = params.getFirst("token");
        if (token == null || token.isBlank()) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }

        Long userId;
        try {
            userId = jwtService.extraireId(token);
        } catch (Exception e) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }

        Utilisateur u = utilisateurs.findById(userId).orElse(null);
        if (u == null) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }
        if (u.getStatut() == StatutCompte.SUSPENDU) {
            response.setStatusCode(HttpStatus.FORBIDDEN);
            return false;
        }

        long dernierId = 0;
        String brut = params.getFirst("dernierId");
        if (brut != null) {
            try {
                dernierId = Math.max(0, Long.parseLong(brut));
            } catch (NumberFormatException e) {
                log.debug("dernierId ignoré : {}", brut);
            }
        }

        attributes.put("userId", userId);
        attributes.put("dernierId", dernierId);
        return true;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                               WebSocketHandler wsHandler, Exception exception) {
    }
}