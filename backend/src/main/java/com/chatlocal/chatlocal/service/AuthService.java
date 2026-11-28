package com.chatlocal.chatlocal.service;

import com.chatlocal.chatlocal.dto.RegisterRequest;
import com.chatlocal.chatlocal.dto.UtilisateurDto;
import com.chatlocal.chatlocal.entity.Enseignant;
import com.chatlocal.chatlocal.entity.Etudiant;
import com.chatlocal.chatlocal.entity.Role;
import com.chatlocal.chatlocal.entity.Utilisateur;
import com.chatlocal.chatlocal.exception.ApiException;
import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.chatlocal.chatlocal.dto.LoginRequest;
import com.chatlocal.chatlocal.dto.LoginResponse;
import com.chatlocal.chatlocal.entity.StatutCompte;
import com.chatlocal.chatlocal.security.JwtService;

@Service
public class AuthService {

    private final UtilisateurRepository utilisateurRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UtilisateurRepository utilisateurRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.utilisateurRepository = utilisateurRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;

    }

    @Transactional
    public UtilisateurDto inscrire(RegisterRequest req) {
        if (!req.motDePasse().equals(req.confirmationMotDePasse())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Les mots de passe ne correspondent pas");
        }
        if (req.role() == Role.ADMINISTRATEUR) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Ce rôle ne peut pas être choisi à l'inscription");
        }
        if (utilisateurRepository.existsByIdentifiant(req.identifiant())) {
            throw new ApiException(HttpStatus.CONFLICT, "Cet identifiant est déjà utilisé");
        }

        Utilisateur u = (req.role() == Role.ENSEIGNANT) ? new Enseignant() : new Etudiant();
        u.setIdentifiant(req.identifiant());
        u.setMotDePasse(passwordEncoder.encode(req.motDePasse()));
        u.setNom(req.nom());
        u.setFiliere(req.filiere());
        u.setNiveau(req.niveau());

        return UtilisateurDto.from(utilisateurRepository.save(u));
    }
    @Transactional(readOnly = true)
    public LoginResponse connecter(LoginRequest req) {
        Utilisateur u = utilisateurRepository.findByIdentifiant(req.identifiant())
                .filter(x -> passwordEncoder.matches(req.motDePasse(), x.getMotDePasse()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Identifiant ou mot de passe incorrect"));

        if (u.getStatut() == StatutCompte.SUSPENDU) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Ce compte est suspendu");
        }

        return new LoginResponse(jwtService.genererToken(u), UtilisateurDto.from(u));
    }
}
