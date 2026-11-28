package com.chatlocal.chatlocal.security;

import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;

public final class ReponseErreur {

    private ReponseErreur() {
    }

    public static void ecrire(HttpServletResponse res, int status, String message) throws IOException {
        res.setStatus(status);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write("{\"status\":" + status + ",\"erreur\":\"" + message + "\"}");
    }
}