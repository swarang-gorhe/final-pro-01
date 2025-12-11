# Talentshire Production Deployment Guide

## 📋 Pre-Deployment Checklist

- [ ] Code review completed
- [ ] All tests passing
- [ ] Security audit passed
- [ ] Load testing completed
- [ ] Database backups working
- [ ] Monitoring configured
- [ ] Incident response plan ready
- [ ] Team trained on deployment

## 🚀 Deployment Steps

### Step 1: Prepare Production Environment

```bash
# Create production database
createdb talentshire_prod
createdb talentshire_backup

# Initialize PostgreSQL
psql -U postgres -d talentshire_prod < shared/schema.sql

# Verify MongoDB is running
docker exec talentshire-mongodb mongosh --eval "db.version()"
```

### Step 2: Deploy Backend

```bash
# Build production Docker image
docker build -t talentshire-backend:prod -f Dockerfile.backend .

# Tag and push to registry
docker tag talentshire-backend:prod myregistry.azurecr.io/talentshire-backend:prod
docker push myregistry.azurecr.io/talentshire-backend:prod

# Or run directly
docker run -d \
  --name talentshire-backend-prod \
  -e DATABASE_URL=postgresql://user:pass@db:5432/talentshire_prod \
  -e MONGO_URL=mongodb://user:pass@mongodb:27017/talentshire \
  -e JWT_SECRET=$JWT_SECRET \
  -p 8000:8000 \
  talentshire-backend:prod
```

### Step 3: Deploy Frontend

```bash
# Build production bundle
cd frontend
npm install
npm run build

# The dist/ folder is ready for deployment

# Deploy to CDN or static host
aws s3 sync dist/ s3://talentshire-frontend/
# or
gsutil -m cp -r dist/* gs://talentshire-frontend/

# or run with nginx
docker run -d \
  --name talentshire-frontend \
  -p 80:80 \
  -v $(pwd)/dist:/usr/share/nginx/html \
  nginx:latest
```

### Step 4: Configure Reverse Proxy (Nginx)

Create `nginx.conf`:

```nginx
upstream backend {
    server backend:8000;
}

server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    ssl_certificate /etc/ssl/certs/cert.pem;
    ssl_certificate_key /etc/ssl/private/key.pem;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Compression
    gzip on;
    gzip_types text/plain application/json application/javascript;

    location / {
        proxy_pass http://backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_request_buffering off;
        proxy_buffering off;
    }
}
```

### Step 5: Database Migration (if needed)

```bash
# Backup current production database
pg_dump -U postgres talentshire_prod > backup_$(date +%Y%m%d_%H%M%S).sql

# Apply migrations
psql -U postgres -d talentshire_prod < migrations/001_initial_schema.sql

# Verify
psql -U postgres -d talentshire_prod -c "SELECT COUNT(*) FROM mcq_questions;"
```

### Step 6: Health Check

```bash
# Verify backend is running
curl -X GET http://localhost:8000/health

# Expected response:
# {"status": "healthy"}

# Verify API endpoints
curl -X GET http://localhost:8000/api/tests

# Expected response:
# {"success": true, "data": {...}}
```

## 🔒 Security Configuration

### Environment Variables

Create `.env.production`:

```
# Database
DATABASE_URL=postgresql://user:strong_password@db-host:5432/talentshire_prod
POSTGRES_USER=postgres
POSTGRES_PASSWORD=strong_password

# MongoDB
MONGO_URL=mongodb://mongo_user:mongo_password@mongo-host:27017/talentshire
MONGO_DB_NAME=talentshire

# API
JWT_SECRET=generate-strong-random-string-here
API_PORT=8000
PYTHONUNBUFFERED=1
ENVIRONMENT=production

# Frontend
VITE_API_URL=https://api.yourdomain.com/api
```

### Secrets Management

```bash
# Using AWS Secrets Manager
aws secretsmanager create-secret \
  --name talentshire/prod/jwt-secret \
  --secret-string $(openssl rand -base64 32)

# Using HashiCorp Vault
vault kv put secret/talentshire/prod \
  jwt_secret=$(openssl rand -base64 32) \
  db_password=$(openssl rand -base64 16)
```

## 📊 Monitoring Setup

### Prometheus Metrics

Add to backend main.py:

```python
from prometheus_client import Counter, Histogram, generate_latest

# Metrics
request_count = Counter('api_requests_total', 'Total API requests')
request_duration = Histogram('api_request_duration_seconds', 'API request duration')

@app.get("/metrics")
def metrics():
    return generate_latest()
```

### Health Checks

```bash
# Add to docker-compose
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 40s
```

## 🔄 Scaling Strategy

### Horizontal Scaling

```bash
# Run multiple backend instances
docker run -d --name backend-1 -p 8001:8000 talentshire-backend:prod
docker run -d --name backend-2 -p 8002:8000 talentshire-backend:prod
docker run -d --name backend-3 -p 8003:8000 talentshire-backend:prod

# Nginx load balancing
upstream backend {
    server backend-1:8000;
    server backend-2:8000;
    server backend-3:8000;
}
```

### Database Optimization

```sql
-- Create indexes for better performance
CREATE INDEX idx_tests_status ON tests(status);
CREATE INDEX idx_assignments_candidate ON test_assignments(candidate_id);
CREATE INDEX idx_mcq_difficulty ON mcq_questions(difficulty);
CREATE INDEX idx_coding_language ON coding_questions(language);
```

## 📈 Performance Tuning

### PostgreSQL Tuning

```bash
# Edit postgresql.conf
shared_buffers = 256MB                # 25% of RAM
effective_cache_size = 1GB             # 50-75% of RAM
work_mem = 4MB                         # shared_buffers / max_connections
maintenance_work_mem = 64MB            # 10% of RAM
random_page_cost = 1.1                 # For SSD
```

### Backend Optimization

```python
# Connection pooling
from sqlalchemy import create_engine
from sqlalchemy.pool import QueuePool

engine = create_engine(
    DATABASE_URL,
    poolclass=QueuePool,
    pool_size=20,
    max_overflow=40,
    pool_pre_ping=True,
)
```

## 🚨 Backup & Recovery

### Automated Backups

```bash
#!/bin/bash
# backup.sh
BACKUP_DIR="/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# PostgreSQL
docker exec talentshire-postgres pg_dump -U postgres talentshire_prod \
  | gzip > $BACKUP_DIR/pg_backup_$TIMESTAMP.sql.gz

# MongoDB  
docker exec talentshire-mongodb mongodump -u admin -p $MONGO_PASSWORD \
  --out $BACKUP_DIR/mongo_backup_$TIMESTAMP

# Upload to S3
aws s3 cp $BACKUP_DIR/pg_backup_$TIMESTAMP.sql.gz s3://talentshire-backups/
aws s3 cp $BACKUP_DIR/mongo_backup_$TIMESTAMP s3://talentshire-backups/ --recursive
```

### Recovery Procedure

```bash
# PostgreSQL recovery
gunzip < backup.sql.gz | psql -U postgres -d talentshire_prod

# MongoDB recovery
mongorestore -u admin -p $MONGO_PASSWORD /path/to/backup
```

## 📋 Rollback Plan

```bash
# Keep previous production image
docker tag talentshire-backend:prod talentshire-backend:prod-v1.0.0

# Quick rollback
docker stop talentshire-backend-prod
docker run -d \
  --name talentshire-backend-prod \
  -e DATABASE_URL=$DATABASE_URL \
  talentshire-backend:prod-v1.0.0
```

## ✅ Post-Deployment Verification

```bash
# Check all services
docker ps -a

# Verify database connectivity
psql -U postgres -d talentshire_prod -c "SELECT COUNT(*) FROM users;"

# Check API endpoints
curl -X GET https://api.yourdomain.com/api/tests

# Monitor logs
docker logs -f talentshire-backend-prod

# Check performance metrics
curl http://localhost:8000/metrics
```

## 🔔 Alerting & Monitoring

### Critical Alerts

Configure alerts for:
- API response time > 1s
- Error rate > 1%
- Database connections > 80%
- Disk space < 10%
- Memory usage > 85%
- Failed requests > 5

### Dashboard URLs

- Grafana: https://monitoring.yourdomain.com
- Prometheus: https://monitoring.yourdomain.com:9090
- Application Logs: https://logs.yourdomain.com

## 📞 Support During Deployment

- On-call engineer: [contact info]
- Incident channel: #talentshire-incidents
- War room: [meeting link]
- Status page: https://status.yourdomain.com

---

**Last Updated**: 2024-12-11
**Deployed By**: [Your Name]
**Deployment Duration**: ~30 minutes (with zero downtime)
