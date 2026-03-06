import os
import torch
from TTS.tts.configs.vits_config import VitsConfig
from TTS.tts.models.vits import Vits
from TTS.utils.audio import AudioProcessor
from TTS.tts.utils.text.tokenizer import TTSTokenizer

from TTS.utils.synthesizer import Synthesizer

def test_inference(checkpoint_path, config_path, output_wav, text):
    # Initialize Synthesizer
    syn = Synthesizer(
        tts_checkpoint=checkpoint_path,
        tts_config_path=config_path,
        use_cuda=False
    )
    
    # Inference
    print(f"Generating audio for: {text}")
    wav = syn.tts(text)
    
    # Save
    syn.save_wav(wav, output_wav)
    print(f"Saved to {output_wav}")

if __name__ == "__main__":
    import glob
    # Find latest run
    runs = glob.glob("output/vits_nepali_female_chars-*")
    if not runs:
        # Fallback to previous runs
        runs = glob.glob("output/vits_nepali_female-*")
    
    runs.sort(key=os.path.getmtime, reverse=True)
    latest_run = runs[0]
    
    config_file = os.path.join(latest_run, "config.json")
    
    # Find latest checkpoint in that run
    ckpts = glob.glob(os.path.join(latest_run, "checkpoint_*.pth"))
    if not ckpts:
        # If no checkpoint in latest run, maybe use previous run's latest
        print(f"No checkpoints in {latest_run}, checking previous runs...")
        for run in runs:
            ckpts = glob.glob(os.path.join(run, "checkpoint_*.pth"))
            if ckpts:
                latest_run = run
                config_file = os.path.join(latest_run, "config.json")
                break
    
    ckpts.sort(key=lambda x: int(os.path.basename(x).split('_')[1].split('.')[0]), reverse=True)
    checkpoint = ckpts[0]
    
    print(f"Using run: {latest_run}")
    print(f"Using checkpoint: {checkpoint}")
    
    test_sentences = [
        "नमस्कार, मेरो नाम रेटिकल हो।",
        "मेरो नाम कृतिश ढिताल हो। म एउटा सफ्टवेयर डेभलपर हुँ।",
       "गाउँमा बिहान सबेरै उज्यालो हुन्छ। कुखुराले बास बोल्छन् र किसानहरू खेतबारीमा काम गर्न जान्छन्। बालबालिका स्कुल जान तयार हुन्छन्। आमाहरू बिहानको खाजा बनाउन व्यस्त हुन्छन्। गाउँको वातावरण शान्त र रमणीय हुन्छ।",
       "नेपालको इतिहास धेरै पुरानो छ। प्राचीन कालमा यहाँ गोपाल, महिषपाल, किराँत, लिच्छवी र मल्ल राजाहरूको शासन थियो। त्यसपछि शाह वंशले नेपालको एकीकरण गरे। पृथ्वीनारायण शाहले साना-साना राज्यहरूलाई मिलाएर ठुलो नेपाल बनाए। उनको सपना थियो - एउटा अटल, सशक्त र समृद्ध नेपाल। आज हामी उनैको देनले स्वतन्त्र नेपालमा बाँचिरहेका छौं। हामीले यो मुलुकको रक्षा र विकासमा सधैं तत्पर रहनुपर्छ। यो हामी सबै नेपालीको कर्तव्य हो।",
       "काठमाडौं उपत्यका नेपालको सांस्कृतिक, आर्थिक र राजनीतिक केन्द्र हो। यहाँ सात वटा विश्व सम्पदा सूचीमा सूचीकृत स्मारकहरू छन् - पशुपतिनाथ, स्वयम्भूनाथ, बौद्धनाथ, वासुकीश्वर, चाँगुनारायण, केशरीनारायणको पाटन दरबार क्षेत्र र भक्तपुर दरबार क्षेत्र। यी स्मारकहरू नेपाली कला, वास्तुकला र धार्मिक सहिष्णुताको जीवन्त उदाहरण हुन्। तर, अव्यवस्थित सहरीकरण, वायु प्रदूषण र भूकम्पपछिको पुनर्निर्माणमा देखिएको सुस्तताले यी सम्पदाहरू जोखिममा परेका छन्। उपत्यकामा बढ्दो जनसङ्ख्याको चाप, यातायात व्यवस्थापनको चुनौती र खानेपानीको हाहाकारले जनजीवन कष्टकर बनेको छ। पुराना बस्तीहरूले आफ्नो मौलिकता गुमाउँदै गएका छन् भने खुला ठाउँहरू कम हुँदै गएका छन्। उपत्यकाको समृद्ध सांस्कृतिक विरासतलाई जोगाउन र यसको दिगो विकासका लागि ठोस योजना र तत्काल कार्यान्वयन आवश्यक देखिएको छ।"
    ]
    
    for i, text in enumerate(test_sentences):
        output = f"test_output_latest_{i}.wav"
        test_inference(checkpoint, config_file, output, text)
