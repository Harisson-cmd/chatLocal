package com.chatlocal.chatlocal.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StockageService {

    private final Path dossier;

    public StockageService(@Value("${app.upload.dir}") String dir) throws IOException {
        this.dossier = Path.of(dir).toAbsolutePath().normalize();
        Files.createDirectories(dossier);
    }

    public String enregistrer(MultipartFile fichier, String extension) {
        String nomDisque = UUID.randomUUID() + extension;
        Path cible = dossier.resolve(nomDisque).normalize();
        if (!cible.startsWith(dossier)) {
            throw erreur(400, "Nom de fichier invalide.");
        }

        // écriture dans un fichier temporaire puis renommage : pas de fichier à moitié écrit
        Path temporaire = null;
        try {
            temporaire = Files.createTempFile(dossier, "tmp-", ".part");
            try (InputStream in = fichier.getInputStream()) {
                Files.copy(in, temporaire, StandardCopyOption.REPLACE_EXISTING);
            }
            Files.move(temporaire, cible, StandardCopyOption.ATOMIC_MOVE);
            return nomDisque;
        } catch (IOException e) {
            if (temporaire != null) {
                try {
                    Files.deleteIfExists(temporaire);
                } catch (IOException ignore) {
                    // un .part qui reste ne gêne personne
                }
            }
            throw erreur(500, "Erreur lors de l'enregistrement du fichier.");
        }
    }

    public Resource charger(String nomDisque) {
        Path chemin = dossier.resolve(nomDisque).normalize();
        if (!chemin.startsWith(dossier) || !Files.isReadable(chemin)) {
            throw erreur(404, "Le fichier n'est plus disponible sur le serveur.");
        }
        return new FileSystemResource(chemin);
    }

    public void supprimer(String nomDisque) {
        try {
            Files.deleteIfExists(dossier.resolve(nomDisque).normalize());
        } catch (IOException ignore) {
            // appelé seulement pour annuler un dépôt raté
        }
    }

    private ResponseStatusException erreur(int code, String message) {
        return new ResponseStatusException(HttpStatusCode.valueOf(code), message);
    }
}
