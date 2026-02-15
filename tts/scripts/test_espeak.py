from TTS.tts.utils.text.phonemizers import ESpeak
import sys

try:
    p = ESpeak(language='ne')
    res = p.phonemize("पूर्णा जोशीको जन्म सुदूरपश्चिम नेपालको डोटी जिल्लामा भएको हो", separator='')
    print(f"Success! Phonemes: '{res}'")
except Exception as e:
    print(f"Error: {e}")
    sys.exit(1)
