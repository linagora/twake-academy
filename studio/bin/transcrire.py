#!/usr/bin/env python3
"""Transcription de contrôle de la voix d'une vidéo livrée (faster-whisper, modèle small, sur le processeur).

    npm run transcrire -- out/mail/message-absence/fr/twake-mail-message-absence-fr.mp4 [autres .mp4…] [--langue en]

La langue se lit dans le nom du fichier (…-fr.mp4, …-en.mp4) ; --langue l'impose, avec un vocabulaire réduit à « Twake,
LINAGORA. » (le vocabulaire complet écrit « Twake.ai » quoi que dise la voix ; sans vocabulaire, « Twake » en début de
phrase n'est pas entendu). Contrôle de « Twake.ai » dans une voix française : --langue en puis --langue fr doivent
chacune entendre « Twake AI », un seul « AI » (et non « Twake I .I. » ou « Twake Hay High »). Chaque phrase s'affiche avec son début et sa fin ; un
silence de plus de 0,6 s entre deux mots est signalé (PAUSE), de même qu'un mot suspect : sigle mal lu (« Monsieur »
pour MCP), nombre inventé (« million », « méga »). Code 2 si un mot suspect apparaît : reprendre la phrase (voir la page
« Charte des vidéos et des voix »). Installation, une fois : pip install --user faster-whisper
"""
import re
import sys
from pathlib import Path

# Vocabulaire donné au modèle : sans lui, « Twake » en début de phrase est mal entendu.
VOCABULAIRE = {
    'fr': "Twake, Twake.ai, Twake Mail, Twake Drive, Twake Chat, Twake Calendar, Grist, OnlyOffice, Visio, LINAGORA, MCP.",
    'en': "Twake, Twake.ai, Twake Mail, Twake Drive, Twake Chat, Twake Calendar, Grist, OnlyOffice, Visio, LINAGORA, MCP.",
}
# Mots qui, dans nos vidéos, trahissent toujours une erreur de la voix de synthèse.
SUSPECTS = re.compile(r'\b(monsieur|millions?|m[eé]ga)\b', re.IGNORECASE)
PAUSE = 0.6


def langue_de(fichier: Path) -> str:
    m = re.search(r'-(fr|en)\.(mp4|wav|mp3)$', fichier.name)
    if not m:
        sys.exit(f'{fichier.name} : langue introuvable dans le nom (…-fr.mp4 ou …-en.mp4 attendu)')
    return m.group(1)


def main() -> int:
    args = sys.argv[1:]
    imposee = None
    if '--langue' in args:
        i = args.index('--langue')
        imposee = args[i + 1] if i + 1 < len(args) else None
        if imposee not in VOCABULAIRE:
            sys.exit('--langue fr ou --langue en attendu')
        del args[i:i + 2]
    fichiers = [Path(f) for f in args]
    if not fichiers:
        print(__doc__)
        return 1
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit('faster-whisper absent : pip install --user faster-whisper')
    modele = WhisperModel('small', device='cpu', compute_type='int8')
    suspects = 0
    for fichier in fichiers:
        langue = imposee or langue_de(fichier)
        vocabulaire = 'Twake, LINAGORA.' if imposee else VOCABULAIRE[langue]
        segments, _ = modele.transcribe(str(fichier), language=langue, initial_prompt=vocabulaire, word_timestamps=True)
        print(f'\n=== {fichier.name}' + (f' (transcription en {langue})' if imposee else ''))
        for s in segments:
            mots = list(s.words or [])
            pauses = [f'{mots[i].start:.1f} s (+{mots[i].start - mots[i - 1].end:.1f})'
                      for i in range(1, len(mots)) if mots[i].start - mots[i - 1].end > PAUSE]
            texte = s.text.strip()
            ligne = f'[{s.start:6.1f}-{s.end:6.1f}] {texte}'
            if pauses:
                ligne += f'   PAUSE {", ".join(pauses)}'
            trouves = SUSPECTS.findall(texte)
            if trouves:
                suspects += len(trouves)
                ligne += f'   SUSPECT {", ".join(trouves)}'
            print(ligne)
    if suspects:
        print(f'\n{suspects} mot(s) suspect(s) : reprendre la phrase (npm run voix) et remonter la vidéo.')
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
