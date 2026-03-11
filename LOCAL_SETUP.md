# PollFlow - Local Setup Guide

This guide will help you run PollFlow completely offline on your local machine.

## Prerequisites

Before starting, ensure you have installed:
- **Node.js** (version 18 or higher): [Download](https://nodejs.org/)
- **PostgreSQL** (version 14 or higher): [Download](https://www.postgresql.org/download/)
- **Ollama** (for AI features): [Download](https://ollama.ai/)

---

## Step 1: Install PostgreSQL

### Windows
1. Download the installer from [postgresql.org](https://www.postgresql.org/download/windows/)
2. Run the installer and follow the prompts
3. Remember the password you set for the `postgres` user
4. Default port is 5432

### macOS
```bash
# Using Homebrew
brew install postgresql@15
brew services start postgresql@15
```

### Linux (Ubuntu/Debian)
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
```

### Create the Database
```bash
# Connect to PostgreSQL
psql -U postgres

# Create the database (in psql shell)
CREATE DATABASE pollflow;
\q
```

---

## Step 2: Install Ollama

Ollama runs AI models locally on your machine - no internet or API keys needed.

### Windows
Download from [ollama.ai](https://ollama.ai/) and run the installer.

### macOS
```bash
# Using Homebrew
brew install ollama

# Or download from ollama.ai
```

### Linux
```bash
curl -fsSL https://ollama.ai/install.sh | sh
```

### Download the AI Model
After installing Ollama, download the model:

```bash
# Start Ollama service (if not auto-started)
ollama serve

# In a new terminal, pull the model (about 2GB download)
ollama pull llama3.2

# Alternative smaller model (about 1.5GB)
ollama pull mistral
```

**Recommended models:**
- `llama3.2` - Best quality, ~2GB (default)
- `mistral` - Good balance of speed/quality, ~1.5GB  
- `llama3.2:1b` - Faster, smaller, ~800MB

---

## Step 3: Configure Environment

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Edit `.env` with your settings:
```bash
# Database - update password to match your PostgreSQL setup
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/pollflow

# Session secret - generate a random string
SESSION_SECRET=your-super-secret-random-string-here

# AI Configuration - use Ollama for local
USE_OLLAMA=true
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

---

## Step 4: Install Dependencies & Setup Database

```bash
# Install Node.js packages
npm install

# Push the database schema
npm run db:push
```

---

## Step 5: Start the Application

### Start Ollama (if not already running)
```bash
# In a separate terminal
ollama serve
```

### Start PollFlow
```bash
npm run dev
```

The application will be available at: **http://localhost:5000**

---

## Usage Guide

### For Hosts (Teachers/Trainers)

1. **Register** with email and password
2. **Complete onboarding** - select your role and category
3. **Create a session** - give it a name
4. **Start the session** - this generates a room code
5. **Share the room code** with students
6. **Speak into your microphone** - voice is transcribed in real-time
7. **Generate polls** - AI creates questions from your speech, or create manual polls

### For Students

1. **Register** with email and password  
2. **Complete onboarding** - enter your organization details
3. **Join a session** using the room code from your host
4. **Answer polls** as they appear
5. **View results** after the session ends

---

## Invite Students via CSV

Hosts can bulk-import students:

1. Create a CSV file with student emails:
```csv
email
student1@example.com
student2@example.com
```

2. Upload via the session management page
3. Students receive unique invite codes

---

## Troubleshooting

### Database Connection Error
- Ensure PostgreSQL is running: `sudo systemctl status postgresql`
- Check your DATABASE_URL credentials
- Verify the `pollflow` database exists

### Ollama Not Working
- Ensure Ollama is running: `ollama serve`
- Test with: `curl http://localhost:11434/api/tags`
- Verify model is downloaded: `ollama list`

### AI Poll Generation Slow
- First generation is slower (model loading)
- Consider using a smaller model like `llama3.2:1b`
- Ensure you have at least 8GB RAM

### Voice Transcription Not Working
- Use Chrome or Edge browser (Web Speech API)
- Allow microphone access when prompted
- Check browser console for errors

---

## System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| RAM | 8 GB | 16 GB |
| Storage | 5 GB free | 10 GB free |
| CPU | 4 cores | 8 cores |
| GPU | Not required | NVIDIA for faster AI |

---

## Security Notes

For production use:
1. Use a strong `SESSION_SECRET`
2. Enable HTTPS
3. Use a strong PostgreSQL password
4. Consider running behind a reverse proxy

---

## License

PollFlow is free to use for educational purposes.
