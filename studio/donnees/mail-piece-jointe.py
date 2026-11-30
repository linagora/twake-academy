# Pièce jointe fictive (jamais envoyée) de la vidéo « Joindre et ouvrir des pièces jointes » (scenarios/mail/
# pieces-jointes.yml), en français et en anglais, sur le modèle de drive-dossier-demo.py : mêmes fichiers que les captures
# de la page. Aucune personne réelle.
# python3 studio/donnees/mail-piece-jointe.py studio/out/mail/fichiers  →  <dossier>/fr/… et <dossier>/en/…
# Dépendance : python-docx. Le dossier de sortie reste hors du dépôt (out/).
import os
import sys

from docx import Document

out = sys.argv[1]
T = {
    'fr': ('Programme de l’atelier.docx', 'Atelier utilisateurs — programme', [
        '9 h 30 : accueil et tour de table.',
        '10 h : la recherche dans les mails.',
        '11 h : le partage de dossiers dans le Drive.',
        '12 h : questions et suite à donner.']),
    'en': ('Workshop agenda.docx', 'User workshop — agenda', [
        '9:30 am: welcome and introductions.',
        '10 am: searching mail.',
        '11 am: sharing folders in the Drive.',
        '12 pm: questions and next steps.']),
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
