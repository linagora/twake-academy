# Fichier fictif importé (puis supprimé) par la vidéo « Importer et organiser ses fichiers » (scenarios/drive/importer-
# organiser.yml), en français et en anglais, sur le modèle de drive-dossier-demo.py. Personnes fictives des données de démo.
# python3 studio/donnees/drive-fichier-importe.py studio/out/drive/fichiers  →  <dossier>/fr/… et <dossier>/en/…
# Dépendance : python-docx. Le dossier de sortie reste hors du dépôt (out/).
import os
import sys

from docx import Document

out = sys.argv[1]
T = {
    'fr': ('Notes atelier.docx', 'Atelier utilisateurs — notes', [
        'Participants : Camille Martin, Julien Bernard, Léa Moreau.',
        'Sujets abordés : la recherche dans les mails, le partage de dossiers, l’agenda partagé.',
        'Suite : un second atelier en janvier.']),
    'en': ('Workshop notes.docx', 'User workshop — notes', [
        'Attendees: Camille Martin, Julien Bernard, Léa Moreau.',
        'Topics: searching mail, sharing folders, the shared calendar.',
        'Next: a second workshop in January.']),
}
for lang, (nom, titre, paras) in T.items():
    d = os.path.join(out, lang)
    os.makedirs(d, exist_ok=True)
    doc = Document()
    doc.add_heading(titre, 1)
    for p in paras:
        doc.add_paragraph(p)
    doc.core_properties.author = 'Twake Academy'
    doc.save(os.path.join(d, nom))
    print(os.path.join(d, nom))
