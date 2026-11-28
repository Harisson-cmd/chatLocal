package com.chatlocal.chatlocal.security;

import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class UtilisateurCourant {

    public Utilisateur courant() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Utilisateur u)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Utilisateur non authentifié");
        }
        return u;
    }
}