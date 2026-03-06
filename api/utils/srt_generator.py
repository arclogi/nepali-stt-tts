import datetime

def format_timestamp(seconds: float) -> str:
    td = datetime.timedelta(seconds=seconds)
    total_seconds = int(td.total_seconds())
    hours = total_seconds // 3600
    minutes = (total_seconds % 3600) // 60
    secs = total_seconds % 60
    millis = int(td.microseconds / 1000)
    return f"{hours:02}:{minutes:02}:{secs:02},{millis:03}"

def generate_srt(transcription: str, duration: float = 5.0) -> str:
    """
    Generates a simple SRT file from transcription.
    """
    lines = transcription.split(". ")
    srt_content = ""
    
    # Estimate timing if not provided
    chunk_duration = duration / max(len(lines), 1)
    
    for i, line in enumerate(lines):
        start = i * chunk_duration
        end = (i + 1) * chunk_duration
        srt_content += f"{i + 1}\n"
        srt_content += f"{format_timestamp(start)} --> {format_timestamp(end)}\n"
        srt_content += f"{line.strip()}\n\n"
        
    return srt_content
