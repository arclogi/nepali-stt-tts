import os
import time
import torch
from TTS.utils.synthesizer import Synthesizer

def stress_test(checkpoint_path, config_path):
    print("Starting Stress Test...")
    
    # Initialize Synthesizer
    start_time = time.time()
    syn = Synthesizer(
        tts_checkpoint=checkpoint_path,
        tts_config_path=config_path,
        use_cuda=False
    )
    init_time = time.time() - start_time
    print(f"Initialization took {init_time:.2f} seconds")
    
    # Test 1: Short sentence
    text_short = "नमस्ते।"
    start_time = time.time()
    wav = syn.tts(text_short)
    end_time = time.time() - start_time
    print(f"Short sentence inference: {end_time:.2f} seconds")
    
    # Test 2: Medium sentence
    text_med = "नेपालको राजधानी काठमाडौँ हो र यो एक ऐतिहासिक सहर हो।"
    start_time = time.time()
    wav = syn.tts(text_med)
    end_time = time.time() - start_time
    print(f"Medium sentence inference: {end_time:.2f} seconds")
    
    # Test 3: Long text (Stress)
    text_long = """
    नेपाल दक्षिण एशियाको एउटा भूपरिवेष्ठित हिमाली राष्ट्र हो। यसको उत्तरमा चीनको स्वशासित क्षेत्र तिब्बत पर्दछ भने दक्षिण, पूर्व र पश्चिममा भारत पर्दछ। नेपालको कुल क्षेत्रफल १,४७,५१६ वर्ग किलोमिटर छ। यहाँको सर्वोच्च शिखर सगरमाथा विश्वकै अग्लो शिखर हो। नेपाल बहुभाषिक, बहुधार्मिक र बहुसांस्कृतिक देश हो। यहाँ विभिन्न जातजाति र समुदायका मानिसहरू मिलेर बसेका छन्। नेपालको प्राकृतिक सुन्दरताले गर्दा हरेक वर्ष लाखौं पर्यटकहरू यहाँ भ्रमण गर्न आउँछन्। काठमाडौँ उपत्यकाभित्र सातवटा विश्व सम्पदा सूचीमा सूचीकृत स्थलहरू छन्।
    """
    start_time = time.time()
    wav = syn.tts(text_long)
    end_time = time.time() - start_time
    print(f"Long text inference: {end_time:.2f} seconds")
    
    # Test 4: Repeated inference (Stability)
    print("Running 10 repeated inferences...")
    times = []
    for i in range(10):
        t0 = time.time()
        syn.tts(text_short)
        times.append(time.time() - t0)
    avg_time = sum(times) / len(times)
    print(f"Average short inference time: {avg_time:.2f} seconds")

if __name__ == "__main__":
    # Find latest checkpoint
    # I'll just use the one I found earlier for now, or find the absolute latest.
    checkpoint = "output/vits_nepali_female-February-03-2026_03+14PM-0000000/checkpoint_40254.pth"
    config_file = "output/vits_nepali_female-February-03-2026_03+14PM-0000000/config.json"
    
    # Check if a newer one exists from the background training
    import glob
    new_runs = glob.glob("output/vits_nepali_female-February-10-*")
    if new_runs:
        new_runs.sort(reverse=True)
        new_ckpts = glob.glob(os.path.join(new_runs[0], "checkpoint_*.pth"))
        if new_ckpts:
            new_ckpts.sort(key=lambda x: int(x.split('_')[-1].split('.')[0]), reverse=True)
            checkpoint = new_ckpts[0]
            config_file = os.path.join(new_runs[0], "config.json")
            print(f"Using latest checkpoint: {checkpoint}")

    stress_test(checkpoint, config_file)
