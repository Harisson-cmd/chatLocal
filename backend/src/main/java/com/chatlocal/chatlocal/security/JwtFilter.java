package com.chatlocal.chatlocal.security;

import com.chatlocal.chatlocal.entity.StatutCompte;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

public class JwtFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UtilisateurRepository utilisateurRepository;

    public JwtFilter(JwtService jwtService, UtilisateurRepository utilisateurRepository) {
        this.jwtService = jwtService;
        this.utilisateurRepository = utilisateurRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        String entete = req.getHeader("Authorization");
        if (entete == null || !entete.startsWith("Bearer ")) {
            chain.doFilter(req, res);
            return;
        }

        Long id;
        try {
            id = jwtService.extraireId(entete.substring(7));
        } catch (ApiException e) {
            ReponseErreur.ecrire(res, 401, "Jeton invalide ou expiré");
            return;
        }

        Utilisateur u = utilisateurRepository.findById(id).orElse(null);
        if (u == null) {
            ReponseErreur.ecrire(res, 401, "Utilisateur introuvable");
            return;
        }
        if (u.getStatut() == StatutCompte.SUSPENDU) {
            ReponseErreur.ecrire(res, 403, "Ce compte est suspendu");
            return;
        }

        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                u, null, List.of(new SimpleGrantedAuthority("ROLE_" + u.getRole().name())));
        SecurityContextHolder.getContext().setAuthentication(auth);

        chain.doFilter(req, res);
    }
}