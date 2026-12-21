'use client';

import { useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function VoiceControls({
  onTranscript,
  speakBackEnabled,
  onToggleSpeakBack,
  language,
  onLanguageChange,
}: {
  onTranscript: (text: string) => void;
  speakBackEnabled: boolean;
  onToggleSpeakBack: () => void;
  language?: 'en-IN' | 'hi-IN';
  onLanguageChange?: (next: 'en-IN' | 'hi-IN') => void;
}) {
  const [internalLang, setInternalLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const lang = language ?? internalLang;
  const setLang = (next: 'en-IN' | 'hi-IN') => {
    setInternalLang(next);
    onLanguageChange?.(next);
  };
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const handleToggleListening = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setNotice('Voice input is not supported in this browser.');
      return;
    }

    setNotice(null);
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const transcript = event.results[i]?.[0]?.transcript;
        if (transcript) parts.push(transcript);
      }
      const joined = parts.join(' ').trim();
      if (joined) {
        onTranscript(joined);
      }
    };

    recognition.onerror = () => {
      setListening(false);
      setNotice('Could not capture audio. Check microphone permissions.');
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setNotice('Unable to start microphone.');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        value={lang}
        onChange={(event) => setLang(event.target.value as 'en-IN' | 'hi-IN')}
        aria-label="Assistant language"
        className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-secondary focus:border-accent focus:outline-none"
      >
        <option value="en-IN">English</option>
        <option value="hi-IN">हिन्दी (Hindi)</option>
      </select>

      <Button
        type="button"
        variant={listening ? 'danger' : 'outline'}
        size="icon"
        className="h-8 w-8"
        onClick={handleToggleListening}
        aria-label={listening ? 'Stop voice input' : 'Start voice input'}
        aria-pressed={listening}
        title={listening ? 'Listening… click to stop' : 'Dictate message (auto-send off)'}
      >
        {listening ? (
          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </Button>

      <Button
        type="button"
        variant={speakBackEnabled ? 'secondary' : 'ghost'}
        size="icon"
        className="h-8 w-8"
        onClick={onToggleSpeakBack}
        aria-label={speakBackEnabled ? 'Disable spoken replies' : 'Enable spoken replies'}
        aria-pressed={speakBackEnabled}
        title={speakBackEnabled ? 'Spoken replies on' : 'Spoken replies off'}
      >
        {speakBackEnabled ? (
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </Button>

      {notice && <span className="text-[11px] text-secondary">{notice}</span>}
    </div>
  );
}
