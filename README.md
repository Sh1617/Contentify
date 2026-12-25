# Fix My Resume

AI-powered resume optimization platform that improves LaTeX resumes based on job descriptions using Large Language Models (LLMs). The platform analyzes resumes, enhances ATS compatibility, recommends relevant keywords, generates optimized LaTeX, and provides downloadable PDF previews through an intuitive web interface.

---

# Overview

Fix My Resume helps job seekers tailor their resumes for specific job descriptions in seconds.

Users simply:

- Paste their LaTeX resume
- Paste the target job description
- Generate an optimized ATS-friendly resume
- Download the improved PDF

The platform also tracks user credits, authentication, optimization history, and provides an admin dashboard.

---

# Features

## AI Resume Optimization

- Optimize LaTeX resumes
- Improve ATS compatibility
- Match job descriptions
- Preserve formatting
- Professional wording improvements

---

## ATS Enhancement

Generates:

- ATS Score
- Missing keywords
- Keyword recommendations
- Resume improvements
- Change summary

---

## PDF Preview

- Compile optimized LaTeX
- Preview PDF inside the application
- Download optimized resume

---

## User Authentication

- Secure login/signup
- Supabase Authentication
- Session management

---

## Credit System

- Credit-based resume optimization
- Track remaining credits
- Purchase-ready architecture

---

## Admin Dashboard

Admin can:

- View users
- Manage credits
- Monitor transactions
- Track platform usage

---

# Tech Stack

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- React Router

---

## Backend / Services

- Supabase
- PostgreSQL
- Edge Functions

---

## AI

- Large Language Models (LLMs)
- Prompt Engineering
- ATS Optimization
- Resume Analysis

---

# Architecture

```
                 User
                   │
                   ▼
          React + Vite Frontend
                   │
                   ▼
        Resume Optimization Engine
                   │
       ┌───────────┼─────────────┐
       │           │             │
       ▼           ▼             ▼
 Resume AI   ATS Analyzer   PDF Compiler
       │           │             │
       └───────────┼─────────────┘
                   │
                   ▼
          Supabase Backend
                   │
                   ▼
             PostgreSQL
```

---

# Workflow

### 1. Authentication

- Sign up/Login
- Secure session management

---

### 2. Resume Upload

User pastes:

- LaTeX Resume

User also provides:

- Job Description

---

### 3. AI Optimization

The AI:

- Analyzes resume
- Compares with job description
- Improves ATS score
- Adds missing keywords
- Generates optimized LaTeX
- Summarizes improvements

---

### 4. PDF Generation

- Compile optimized LaTeX
- Preview generated PDF
- Download final resume

---

### 5. Dashboard

Displays:

- Remaining credits
- Optimization history
- User profile
- Transactions

---

# Key Features

- AI Resume Optimization
- ATS Resume Analysis
- Job Description Matching
- Keyword Extraction
- PDF Preview
- Authentication
- Credit Management
- Admin Dashboard
- Responsive UI

---

# Project Structure

```
fix-my-resume/

├── src/
│   ├── pages/
│   ├── components/
│   ├── hooks/
│   ├── integrations/
│   ├── lib/
│   └── main.tsx
│
├── supabase/
│   ├── functions/
│   ├── migrations/
│   └── config
│
├── public/
├── package.json
└── README.md
```

---

# Installation

Clone the repository

```bash
git clone https://github.com/<your-username>/fix-my-resume.git

cd fix-my-resume
```

Install dependencies

```bash
npm install
```

Create a `.env` file

```env
VITE_SUPABASE_URL=your_supabase_url

VITE_SUPABASE_ANON_KEY=your_supabase_key
```

Run locally

```bash
npm run dev
```

Application

```
http://localhost:5173
```

---

# Future Improvements

- Multi-LLM support
- Resume templates
- AI cover letter generator
- Interview preparation assistant
- Resume version management
- LinkedIn profile optimization
- Multi-language support
- AI career recommendations
- Stripe payment integration

---

# Resume Highlights

This project demonstrates:

- Generative AI Integration
- Prompt Engineering
- Resume Optimization
- ATS Analysis
- React + TypeScript
- Supabase Authentication
- PostgreSQL
- Credit Management System
- PDF Generation
- Modern Frontend Development

---
