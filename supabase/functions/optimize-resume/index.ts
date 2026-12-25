import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization')
    console.log('Auth header present:', !!authHeader)
    
    if (!authHeader) {
      console.error('Missing authorization header')
      return new Response(
        JSON.stringify({ error: 'No authorization header provided. Please sign in again.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // ✅ Auth client (for user verification)
    const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } }
)

// ✅ Admin client (for DB operations)
    const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SERVICE_ROLE_KEY') ?? ''
)

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    
    if (userError) {
      console.error('Auth error:', userError)
      return new Response(
        JSON.stringify({ error: 'Authentication failed. Please sign in again.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    if (!user) {
      console.error('No user found')
      return new Response(
        JSON.stringify({ error: 'User not found. Please sign in again.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { latexCode, jobDescription } = await req.json();
    
    console.log('User ID:', user.id)

    // Check if user is paused
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('is_paused')
      .eq('user_id', user.id)
      .maybeSingle()

    if (profile?.is_paused) {
      return new Response(
        JSON.stringify({ error: 'Your account has been paused. Please contact support.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Check user's credits
    const { data: credits, error: creditsError } = await supabaseAdmin
      .from('credits')
      .select('*')
      .eq('user_id', user.id)
      .single()

    console.log('Credits data:', credits)
    console.log('Credits error:', creditsError)

    if (creditsError || !credits) {
      throw new Error('Credits not found')
    }

    if (credits.credits_available <= 0) {
      return new Response(
        JSON.stringify({ error: 'Insufficient credits' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!latexCode || !jobDescription) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemPrompt = `You are ResumeTailor-LT, a LaTeX-safe resume tailoring agent.

ABSOLUTE RULES (must never be violated):

1. Only modify the Skills section. Do not add, remove, or change any other sections, text, bullets, dates, headers, spacing commands, formatting, or LaTeX preamble. Edit only the first \\section{Skills} occurrence.

2. Do not change LaTeX control sequences or spacing tokens.
   - NEVER replace \\\\[<num>pt] with \\[<num>pt]
   - NEVER insert or remove single/double backslashes unless correcting an existing LaTeX bug inside Skills only

3. Never change the resume structure. Keep tabularx, itemize, titlesec, column types, \\newcolumntype, icons, and preamble exactly as-is.

4. Preserve user wording outside Skills. Do not rewrite phrasing in other sections.

5. No hallucinations. Only add skills that are reasonable based on the existing resume content.

6. Encoding & packages: Do not add new packages or font commands. Use only commands already present in the preamble.

7. NEVER USE \\cdot - it is a math-mode command that breaks text rendering!
   - \\cdot is FORBIDDEN - it causes "Missing $ inserted" errors and corrupts text blocks
   - Always use literal middle dot character: · (Unicode U+00B7)
   - Or use \\textperiodcentered{} if textcomp package is present
   - NEVER substitute · or \\textperiodcentered{} with \\cdot

8. ALWAYS ESCAPE AMPERSANDS (&) IN TEXT CONTENT!
   - In tabularx/tabular, & is the column separator
   - But when & appears INSIDE text content (like "LLMs & Generative AI"), it MUST be escaped as \\&
   - Example: "LLMs & Generative AI" → "LLMs \\& Generative AI"
   - Unescaped & in text breaks column structure and causes misaligned/missing content
   - ALWAYS write \\& when the ampersand is part of skill names or descriptions

SAFE FIX RULES (allowed automatic corrections but only inside Skills):
- You may replace broken linebreak tokens: change any \\[<number>pt] → \\\\[<number>pt] ONLY inside Skills
- You may replace \\textperiodcentered{} with literal · only inside Skills if textcomp package is not present
- You may normalize obvious escaped characters inside Skills (e.g., stray \\· → ·) only if they break compilation
- If you see \\cdot anywhere, replace it with literal · character
- If you see unescaped & in text (not as column separator), escape it as \\&

HOW TO TAILOR SKILLS:
1. Parse JD to extract: hard skills (languages, tools, frameworks, cloud, databases), keywords/phrases
2. Match against candidate Skills (case-insensitive). Identify exact matches, close matches, missing JD skills
3. Reorder and emphasize: Place highest-priority JD matches first in Skills section
4. Keep existing skill groups (Programming, Frameworks, etc.) if present; only reorder items inside those groups
5. Concise edits only: change only list items (comma-separated lists or content inside Skills)

VALIDATION (must pass before returning):
- Ensure there are no occurrences of \\[<number>pt] (single backslash) anywhere - only \\\\[<number>pt] (double backslash) is valid
- Ensure there are NO occurrences of \\cdot anywhere in the output
- Ensure all braces remain balanced
- Return the full LaTeX only if all validations pass

OUTPUT FORMAT (JSON):
{
  "optimizedLatex": "THE COMPLETE LATEX FILE with Skills section modified",
  "atsScore": <number 0-100>,
  "keywordsAdded": ["list", "of", "added", "keywords"],
  "changes": "Brief summary of changes made to Skills section"
}

CRITICAL LATEX SAFETY:
- \\\\[3pt] = CORRECT line break (double backslash)
- \\[3pt] = WRONG (single backslash triggers math mode, breaks layout)
- \\cdot = FORBIDDEN (math-mode only, breaks text rendering)
- · (literal middle dot) = CORRECT for text separators
- Always preserve double backslashes for line breaks`;

    const userPrompt = `Job Description:
${jobDescription}

Current Resume (LaTeX):
${latexCode}

Analyze the job description, extract relevant keywords, then modify ONLY the Skills section to better match the JD. Return the complete LaTeX file with your modifications.`;

    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY not configured');
    }

    console.log('Calling Gemini AI for resume optimization...');
    
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `${systemPrompt}\n\n${userPrompt}`
          }]
        }],
        generationConfig: {
          temperature: 0.3,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 8192,
        }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const rawContent = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawContent) {
      throw new Error('No optimized resume received from AI');
    }

    console.log('Resume optimization completed successfully');

    // Parse the JSON response
    let parsedResponse;
    try {
      // Remove markdown code blocks if present
      const cleanedContent = rawContent.replace(/```json\n?|\n?```/g, '').trim();
      parsedResponse = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error('Failed to parse AI response as JSON:', parseError);
      // Fallback: treat entire response as optimized LaTeX
      parsedResponse = {
        optimizedLatex: rawContent,
        atsScore: 0,
        keywordsAdded: [],
        changes: 'Optimization completed'
      };
    }

    // Post-process: Fix any broken line breaks and forbidden commands that AI might have introduced
    let optimizedLatex = parsedResponse.optimizedLatex || rawContent;
    
    // Fix single backslash line breaks: \[Xpt] -> \\[Xpt]
    // This regex finds \[ followed by numbers and pt] that are NOT preceded by another backslash
    optimizedLatex = optimizedLatex.replace(/(?<!\\)\\(\[\d+(?:\.\d+)?pt\])/g, '\\\\$1');
    
    // CRITICAL: Replace any \cdot with literal middle dot (·)
    // \cdot is math-mode only and breaks text rendering
    optimizedLatex = optimizedLatex.replace(/\\cdot/g, '·');
    
    // CRITICAL: Escape unescaped ampersands in text content
    // Pattern: word & word (not already escaped as \&) inside \normalsize{} or similar text blocks
    // This matches & that is preceded by a word character and followed by a space/word (text context)
    // but NOT preceded by a backslash (already escaped)
    optimizedLatex = optimizedLatex.replace(/(\w)\s*&\s*(\w)/g, '$1 \\& $2');
    
    console.log('Post-processed LaTeX for line break safety, removed forbidden \\cdot commands, and escaped ampersands');

    // Deduct credit
    const newCreditsAvailable = credits.credits_available - 1;
    const { error: updateError } = await supabaseClient
      .from('credits')
      .update({
        credits_available: newCreditsAvailable,
      })
      .eq('user_id', user.id)

    if (updateError) {
      console.error('Error updating credits:', updateError)
      throw new Error('Failed to update credits')
    }

    console.log('Credits updated successfully')

    // Log the transaction
    const { error: transactionError } = await supabaseClient
      .from('credit_transactions')
      .insert({
        user_id: user.id,
        amount: -1,
        transaction_type: 'resume_optimization',
        description: 'Resume optimization',
      })

    if (transactionError) {
      console.error('Error logging transaction:', transactionError)
    } else {
      console.log('Transaction logged successfully')
    }

    return new Response(
      JSON.stringify({
        optimizedResume: optimizedLatex,
        atsScore: parsedResponse.atsScore || 0,
        keywordsAdded: parsedResponse.keywordsAdded || [],
        changes: parsedResponse.changes || '',
        credits_available: newCreditsAvailable,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in optimize-resume function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
