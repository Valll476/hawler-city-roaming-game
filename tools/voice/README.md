# The singers on the radio

The sung songs are made here, without a singer in the room: a real voice, recorded sentence by sentence, is cut into sounds, and those sounds are given the pitch and length of a tune.

- **The voice**: the open part of the [AsoSoft Speech Corpus for Central-Kurdish Text-To-Speech](https://github.com/AsoSoft/AsoSoft-TTS-Speech-Corpus-for-Central-Kurdish), 522 sentences read by one woman, recorded for making Kurdish speech with computers. MIT licence, © 2022 AsoSoft; its README offers it for research and non-commercial use. The recordings are not kept in this repository.
- **The words**: written for this game, in the shape of Kurdish folk quatrains (`lyrics.py`).
- **The tunes and the band**: written for this game, in Kurdish scales (`songs.py`, `../music.py`).
- The men and the people who answer in the dances are the same voice with a longer throat and other timing.

## Making the songs again

Put the unpacked corpus in `data/voice/TTS-Speech-Corpus-Central-Kurdish/`, install the [Montreal Forced Aligner](https://montreal-forced-aligner.readthedocs.io) and `numpy scipy numba soundfile pyworld`, then:

```bash
python tools/voice/prep.py
```

```bash
cd data/voice && mfa train --clean --single_speaker --output_directory aligned corpus dict.txt model.zip
```

```bash
python tools/voice/bank.py && python tools/voice/songs.py
```

`check.py` tests whether a recogniser can tell the sung words from the words of other lines.
