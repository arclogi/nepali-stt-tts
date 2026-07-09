with open('docker-compose.yml', 'r') as f:
    content = f.read()
content = content.replace('"127.0.0.1:6379:6379"', '"127.0.0.1:6382:6379"')
with open('docker-compose.yml', 'w') as f:
    f.write(content)
