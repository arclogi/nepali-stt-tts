import os
import pty
import select
import subprocess
import time

def run_ssh():
    print("Initiating SSH connection via RunPod gateway...")
    cmd = [
        'ssh', 
        '-o', 'StrictHostKeyChecking=no', 
        '-i', '/Users/reticlex/.ssh/id_ed25519_runpod', 
        's57b8mrtqlnkbq-64411d59@ssh.runpod.io'
    ]
    
    master, slave = pty.openpty()
    
    p = subprocess.Popen(cmd, stdin=slave, stdout=slave, stderr=slave, close_fds=True)
    os.close(slave)
    
    output = []
    
    def send_cmd(text):
        os.write(master, text.encode())
        # Let some output accumulate
        time.sleep(0.5)

    # Wait for the login handshake and banner to print
    time.sleep(5)
    
    try:
        r, _, _ = select.select([master], [], [], 2)
        if r:
            data = os.read(master, 8192)
            output.append(data.decode())
    except Exception as e:
        conn.rollback()
        pass
        
    print("Connected. Executing verification commands...")
    
    # Command 1: nvidia-smi
    send_cmd("nvidia-smi\n")
    time.sleep(3)
    
    # Command 2: PyTorch CUDA check
    send_cmd("python3 -c \"import torch; print('CUDA:', torch.cuda.is_available()); print('Device Name:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'None')\"\n")
    time.sleep(3)
    
    # Command 3: Docker check
    send_cmd("docker --version\n")
    time.sleep(3)
    
    # Close session
    send_cmd("exit\n")
    time.sleep(2)
    
    # Read remaining buffer
    while True:
        r, _, _ = select.select([master], [], [], 2)
        if not r:
            break
        try:
            data = os.read(master, 8192)
            if not data:
                break
            output.append(data.decode())
        except Exception:
            conn.rollback()
            break
            
    print("\n--- Command Output ---")
    full_output = "".join(output)
    print(full_output)
    
    # Save the output to a text file for record
    with open('/workspace/verify_output.txt' if os.path.exists('/workspace') else 'verify_output.txt', 'w') as f:
        f.write(full_output)

if __name__ == '__main__':
    run_ssh()
