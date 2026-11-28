package com.chatlocal.chatlocal.config;

import com.chatlocal.chatlocal.repository.UtilisateurRepository;
import com.chatlocal.chatlocal.security.JwtFilter;
import com.chatlocal.chatlocal.security.JwtService;
import com.chatlocal.chatlocal.security.ReponseErreur;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtService jwtService,
                                           UtilisateurRepository utilisateurRepository) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/auth/**", "/ws", "/ws/**", "/error").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().permitAll()) // fichiers du frontend (Bill)
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) ->
                                ReponseErreur.ecrire(res, 401, "Authentification requise"))
                        .accessDeniedHandler((req, res, ex) ->
                                ReponseErreur.ecrire(res, 403, "Accès interdit")))
                .addFilterBefore(new JwtFilter(jwtService, utilisateurRepository),
                        UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}