package com.chatlocal.chatlocal.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Laisse passer sans authentification les pages de l'interface web (frontend/),
 * servies par Spring. L'API (/api) et le WebSocket (/ws) restent gérés par SecurityConfig.
 */
@Configuration
public class FrontendConfig {

    @Bean
    @Order(1)
    public SecurityFilterChain frontendFilterChain(HttpSecurity http) throws Exception {
        http
                .securityMatcher(request -> estPageWeb(request))
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
        return http.build();
    }

    private static boolean estPageWeb(HttpServletRequest request) {
        String chemin = request.getRequestURI();
        return !chemin.startsWith("/api") && !chemin.startsWith("/ws");
    }
}
