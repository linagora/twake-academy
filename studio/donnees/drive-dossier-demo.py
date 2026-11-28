# Fichiers fictifs du dossier de démo de Twake Drive (drive-dossier-demo.md), en français et en anglais :
# un compte rendu (.docx), deux tableaux (.xlsx), une présentation (.pptx) et une charte (.pdf, via LibreOffice).
# python3 studio/donnees/drive-dossier-demo.py <dossier>  →  <dossier>/fr/… et <dossier>/en/…
# Dépendances : python-docx, openpyxl, python-pptx, LibreOffice (soffice) pour le PDF.
import sys, os, subprocess
from docx import Document
from openpyxl import Workbook
from openpyxl.styles import Font
from pptx import Presentation
from pptx.util import Pt
out = sys.argv[1]
for lang in ('fr', 'en'):
    os.makedirs(os.path.join(out, lang), exist_ok=True)
T = {
 'fr': dict(
  cr=('Compte rendu du comité de pilotage.docx', 'Projet Horizon — Comité de pilotage', ['Participants : Claire Dubois, Thomas Martin, Sophie Bernard.', 'Point d’avancement : la phase pilote est terminée, 120 utilisateurs migrés.', 'Planning : déploiement par vagues à partir du mois prochain.', 'Décision : la formation des utilisateurs commence la semaine prochaine.']),
  budget=('Budget prévisionnel 2027.xlsx', ['Poste', 'T1', 'T2', 'T3', 'T4'], [['Licences', 12000, 12000, 12000, 12000], ['Formation', 8000, 4000, 2000, 2000], ['Accompagnement', 15000, 10000, 5000, 5000], ['Hébergement', 6000, 6000, 6000, 6000]]),
  planning=('Planning de déploiement.xlsx', ['Vague', 'Service', 'Utilisateurs', 'Début'], [['1', 'Direction', 40, 'Janvier'], ['2', 'Ressources humaines', 60, 'Février'], ['3', 'Communication', 35, 'Mars'], ['4', 'Services techniques', 180, 'Avril']]),
  pres=('Présentation du projet Horizon.pptx', ['Projet Horizon', 'Une nouvelle suite collaborative pour nos équipes'], [('Objectifs', ['Un espace de travail unique', 'Des données hébergées en France', 'Une adoption rapide']), ('Calendrier', ['Pilote : terminé', 'Déploiement par vagues : de janvier à avril', 'Bilan : en juin'])]),
  charte=('Charte graphique.pdf', 'Charte graphique — Projet Horizon', ['Couleurs : bleu marine et rouge.', 'Typographie : Inter.', 'Logo : toujours sur fond clair, avec une marge égale à sa hauteur.']),
  dossiers=['Projet Horizon', 'Communication', 'Ressources humaines'], racine='Démo Academy'),
 'en': dict(
  cr=('Steering committee minutes.docx', 'Horizon project — Steering committee', ['Attendees: Claire Dubois, Thomas Martin, Sophie Bernard.', 'Progress: the pilot phase is complete, 120 users migrated.', 'Schedule: rollout in waves starting next month.', 'Decision: user training starts next week.']),
  budget=('2027 budget forecast.xlsx', ['Item', 'Q1', 'Q2', 'Q3', 'Q4'], [['Licenses', 12000, 12000, 12000, 12000], ['Training', 8000, 4000, 2000, 2000], ['Support', 15000, 10000, 5000, 5000], ['Hosting', 6000, 6000, 6000, 6000]]),
  planning=('Rollout schedule.xlsx', ['Wave', 'Department', 'Users', 'Start'], [['1', 'Management', 40, 'January'], ['2', 'Human resources', 60, 'February'], ['3', 'Communication', 35, 'March'], ['4', 'Technical services', 180, 'April']]),
  pres=('Horizon project presentation.pptx', ['Horizon project', 'A new collaborative suite for our teams'], [('Goals', ['A single workspace', 'Data hosted in France', 'Fast adoption']), ('Schedule', ['Pilot: complete', 'Rollout in waves: January to April', 'Review: June'])]),
  charte=('Brand guidelines.pdf', 'Brand guidelines — Horizon project', ['Colors: navy blue and red.', 'Typeface: Inter.', 'Logo: always on a light background, with a margin equal to its height.']),
  dossiers=['Horizon project', 'Communication', 'Human resources'], racine='Academy demo'),
}
for lang, t in T.items():
    d = os.path.join(out, lang)
    nom, titre, paras = t['cr']
    doc = Document(); doc.add_heading(titre, 1)
    for p in paras: doc.add_paragraph(p)
    doc.core_properties.author = 'Twake Academy'; doc.save(os.path.join(d, nom))
    for key in ('budget', 'planning'):
        nom, entete, lignes = t[key]
        wb = Workbook(); ws = wb.active; ws.append(entete)
        for c in ws[1]: c.font = Font(bold=True)
        for l in lignes: ws.append(l)
        wb.properties.creator = 'Twake Academy'; wb.save(os.path.join(d, nom))
    nom, (titre, sous), diapos = t['pres']
    pr = Presentation(); s = pr.slides.add_slide(pr.slide_layouts[0]); s.shapes.title.text = titre; s.placeholders[1].text = sous
    for ti, pts in diapos:
        s = pr.slides.add_slide(pr.slide_layouts[1]); s.shapes.title.text = ti
        tf = s.placeholders[1].text_frame; tf.text = pts[0]
        for p in pts[1:]: tf.add_paragraph().text = p
    pr.core_properties.author = 'Twake Academy'; pr.save(os.path.join(d, nom))
    nom, titre, paras = t['charte']
    tmp = Document(); tmp.add_heading(titre, 1)
    for p in paras: tmp.add_paragraph(p)
    source = os.path.join(d, nom.replace('.pdf', '.docx'))
    tmp.save(source)
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', d, source], check=True, stdout=subprocess.DEVNULL)
    os.remove(source)
