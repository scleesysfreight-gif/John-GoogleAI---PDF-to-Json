/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  FileText, 
  Upload, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  Copy, 
  FileJson,
  X,
  ChevronRight,
  Mail,
  Send,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [showEmailPrompt, setShowEmailPrompt] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      setError(null);
      setResult(null);
    } else if (selectedFile) {
      setError('Please upload a valid PDF file.');
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.type === 'application/pdf') {
      setFile(droppedFile);
      setError(null);
      setResult(null);
    } else if (droppedFile) {
      setError('Please upload a valid PDF file.');
    }
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve(base64String);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const processPdf = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setResult(null);

    try {
      const base64Data = await readFileAsBase64(file);
      
      const response = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: "application/pdf",
                  data: base64Data,
                },
              },
              {
                text: "Extract all meaningful data from this PDF and convert it into a well-structured JSON format. If the document contains tables, represent them as arrays of objects. If it's a form, extract the key-value pairs. Do not merge address components into a single row or string; keep them as separate fields exactly as they appear in the document. Specifically, if a 'Contact' field appears within an address block, replace the label 'Contact' with the next sequential address line number (e.g., address_line_2 or similar). Return ONLY the JSON object, no markdown formatting or extra text.",
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
        },
      });

      const text = response.text;
      if (text) {
        // Try to parse and re-stringify for pretty printing
        try {
          const parsed = JSON.parse(text);
          setResult(JSON.stringify(parsed, null, 2));
        } catch (e) {
          setResult(text);
        }
      } else {
        throw new Error("No content generated from the model.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while processing the PDF.");
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = () => {
    if (result) {
      navigator.clipboard.writeText(result);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setShowEmailPrompt(false);
    setRecipientEmail('');
    setEmailSuccess(false);
    setEmailError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientEmail || !result) return;

    setIsSendingEmail(true);
    setEmailError(null);

    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recipientEmail,
          jsonData: result,
          fileName: file?.name.replace('.pdf', '.json') || 'extracted_data.json'
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send email');

      setEmailSuccess(true);
      setTimeout(() => {
        setShowEmailPrompt(false);
        setEmailSuccess(false);
        setRecipientEmail('');
      }, 2000);
    } catch (err: any) {
      setEmailError(err.message);
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans selection:bg-indigo-100">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
              <FileJson size={20} />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">PDF to JSON</h1>
          </div>
          <div className="flex items-center gap-4 text-sm font-medium text-gray-500">
            <span className="hidden sm:inline">Powered by Gemini 3.1 Pro</span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Left Column: Upload & Info */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <h2 className="text-4xl font-bold tracking-tight text-gray-900">
                Extract data with <span className="text-indigo-600">precision.</span>
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed">
                Upload any PDF document—invoices, reports, or forms—and our AI will automatically structure the data into clean JSON format.
              </p>
            </div>

            <div 
              onDragOver={onDragOver}
              onDrop={onDrop}
              className={cn(
                "relative group cursor-pointer rounded-3xl border-2 border-dashed transition-all duration-300 p-10 flex flex-col items-center justify-center gap-4",
                file 
                  ? "border-indigo-200 bg-indigo-50/30" 
                  : "border-gray-300 hover:border-indigo-400 hover:bg-white bg-white/50"
              )}
              onClick={() => !file && fileInputRef.current?.click()}
            >
              <input 
                type="file" 
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".pdf"
                className="hidden"
              />

              <AnimatePresence mode="wait">
                {!file ? (
                  <motion.div 
                    key="empty"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="text-center"
                  >
                    <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 mx-auto mb-4 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                      <Upload size={32} />
                    </div>
                    <p className="font-medium text-gray-900">Click to upload or drag and drop</p>
                    <p className="text-sm text-gray-500 mt-1">PDF files only (max 20MB)</p>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="selected"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full"
                  >
                    <div className="flex items-center gap-4 bg-white p-4 rounded-2xl shadow-sm border border-indigo-100">
                      <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600">
                        <FileText size={24} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 truncate">{file.name}</p>
                        <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                      <button 
                        onClick={(e) => { e.stopPropagation(); reset(); }}
                        className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 p-4 bg-red-50 text-red-700 rounded-2xl border border-red-100 text-sm"
              >
                <AlertCircle size={18} className="shrink-0" />
                <p>{error}</p>
              </motion.div>
            )}

            <button
              disabled={!file || isProcessing}
              onClick={processPdf}
              className={cn(
                "w-full h-14 rounded-2xl font-semibold text-lg flex items-center justify-center gap-3 transition-all duration-300 shadow-lg",
                !file || isProcessing
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] shadow-indigo-200"
              )}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Processing Document...
                </>
              ) : (
                <>
                  Convert to JSON
                  <ChevronRight size={20} />
                </>
              )}
            </button>

            <div className="pt-4 border-t border-gray-200">
              <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-4">How it works</h3>
              <ul className="space-y-3">
                {[
                  "Upload your PDF document",
                  "Gemini AI analyzes the content",
                  "Data is structured into JSON",
                  "Copy or download the result"
                ].map((step, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm text-gray-600">
                    <div className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center text-[10px] font-bold">
                      {i + 1}
                    </div>
                    {step}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: Result */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-gray-200 shadow-xl shadow-gray-200/50 overflow-hidden flex flex-col h-[600px]">
              <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-400" />
                  <div className="w-2 h-2 rounded-full bg-yellow-400" />
                  <div className="w-2 h-2 rounded-full bg-green-400" />
                  <span className="ml-2 text-xs font-mono text-gray-400 uppercase tracking-widest">Output.json</span>
                </div>
                {result && (
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setShowEmailPrompt(true)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 transition-all"
                    >
                      <Mail size={14} />
                      Email To
                    </button>
                    <button 
                      onClick={copyToClipboard}
                      className={cn(
                        "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                        copySuccess 
                          ? "bg-green-50 text-green-600" 
                          : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                      )}
                    >
                      {copySuccess ? (
                        <>
                          <CheckCircle2 size={14} />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy size={14} />
                          Copy JSON
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
              
              <div className="flex-1 overflow-auto p-6 font-mono text-sm bg-[#1E1E1E]">
                {!result && !isProcessing && (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500 gap-4 opacity-50">
                    <FileJson size={48} strokeWidth={1} />
                    <p>JSON output will appear here</p>
                  </div>
                )}

                {isProcessing && (
                  <div className="h-full flex flex-col items-center justify-center gap-4">
                    <div className="relative">
                      <Loader2 className="animate-spin text-indigo-400" size={48} strokeWidth={1} />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse" />
                      </div>
                    </div>
                    <p className="text-indigo-400 animate-pulse font-sans">Analyzing document structure...</p>
                  </div>
                )}

                {result && (
                  <motion.pre 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-indigo-300"
                  >
                    {result}
                  </motion.pre>
                )}
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* Email Prompt Overlay */}
      <AnimatePresence>
        {showEmailPrompt && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600">
                      <Mail size={20} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">Email JSON</h3>
                      <p className="text-xs text-gray-500">Send extracted data as attachment</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowEmailPrompt(false)}
                    className="p-2 hover:bg-gray-100 rounded-xl text-gray-400 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                {emailSuccess ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="py-8 flex flex-col items-center justify-center gap-4 text-center"
                  >
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                      <CheckCircle2 size={32} />
                    </div>
                    <div>
                      <p className="text-lg font-bold text-gray-900">Email Sent!</p>
                      <p className="text-sm text-gray-500">The JSON file has been sent to {recipientEmail}</p>
                    </div>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSendEmail} className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="email" className="text-sm font-semibold text-gray-700 ml-1">
                        Recipient Email Address
                      </label>
                      <input 
                        id="email"
                        type="email"
                        required
                        placeholder="name@example.com"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        className="w-full h-12 px-4 rounded-xl border border-gray-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                      />
                    </div>

                    {emailError && (
                      <div className="flex items-center gap-2 p-3 bg-red-50 text-red-600 rounded-xl text-xs border border-red-100">
                        <AlertCircle size={14} />
                        {emailError}
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowEmailPrompt(false)}
                        className="flex-1 h-12 rounded-xl font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-all flex items-center justify-center gap-2"
                      >
                        <LogOut size={18} />
                        Exit
                      </button>
                      <button
                        type="submit"
                        disabled={isSendingEmail || !recipientEmail}
                        className="flex-[2] h-12 rounded-xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-200"
                      >
                        {isSendingEmail ? (
                          <Loader2 className="animate-spin" size={18} />
                        ) : (
                          <Send size={18} />
                        )}
                        Send JSON
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto px-6 py-12 border-t border-gray-200 mt-12">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6 text-sm text-gray-500">
          <p>© 2024 PDF to JSON Extractor. Built with Gemini AI Studio.</p>
          <div className="flex items-center gap-6">
            <a href="#" className="hover:text-indigo-600 transition-colors">Privacy</a>
            <a href="#" className="hover:text-indigo-600 transition-colors">Terms</a>
            <a href="#" className="hover:text-indigo-600 transition-colors">Documentation</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
