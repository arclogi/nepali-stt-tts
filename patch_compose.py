import yaml
with open('/opt/arclogi/app/docker-compose.yml', 'r') as f:
    data = yaml.safe_load(f)

for svc_name, svc in data.get('services', {}).items():
    if svc_name == 'db_migration':
        if 'build' in svc:
            del svc['build']
    if 'pull_policy' in svc:
        del svc['pull_policy']

with open('/opt/arclogi/app/docker-compose.yml', 'w') as f:
    yaml.dump(data, f)
