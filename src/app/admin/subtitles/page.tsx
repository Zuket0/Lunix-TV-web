"use client";

import { useState } from "react";
import { Clock, ArrowRight, ArrowLeft, Copy, Check, FileText } from "lucide-react";

export default function AdminSubtitleSync() {
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [secondsInput, setSecondsInput] = useState<string>("1.00");
  const [isCopied, setIsCopied] = useState(false);

  const pad = (num: number, size: number) => {
    return ('000' + num).slice(-size);
  };

  const syncSubtitles = (direction: 'forward' | 'backward') => {
    if (!inputText.trim()) {
      alert("Por favor, pega los subtítulos originales primero.");
      return;
    }

    const seconds = parseFloat(secondsInput);
    if (isNaN(seconds) || seconds <= 0) {
      alert("Por favor, ingresa un número válido de segundos (ejemplo: 1.5 o 2).");
      return;
    }

    // Convertir a milisegundos. 
    const offsetMs = direction === 'forward' ? Math.round(seconds * 1000) : -Math.round(seconds * 1000);

    const result = inputText.replace(/(\d{2}):(\d{2}):(\d{2}),(\d{3})/g, (match, h, m, s, ms) => {
      let absoluteMs = parseInt(h, 10) * 3600000 + 
                       parseInt(m, 10) * 60000 + 
                       parseInt(s, 10) * 1000 + 
                       parseInt(ms, 10);
      
      absoluteMs += offsetMs;
      
      if (absoluteMs < 0) absoluteMs = 0;
      
      const newH = Math.floor(absoluteMs / 3600000);
      let rem = absoluteMs % 3600000;
      const newM = Math.floor(rem / 60000);
      rem = rem % 60000;
      const newS = Math.floor(rem / 1000);
      const newMs = rem % 1000;
      
      return `${pad(newH, 2)}:${pad(newM, 2)}:${pad(newS, 2)},${pad(newMs, 3)}`;
    });

    setOutputText(result);
    setIsCopied(false);
  };

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Error al copiar", err);
    }
  };

  return (
    <div className="flex flex-col h-full p-4 md:p-8 overflow-hidden bg-[#0F0F0F] text-white">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 border-b border-gray-800 pb-4 md:pb-6 shrink-0 gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#BB86FC] tracking-tight flex items-center">
            <Clock className="w-6 h-6 md:w-8 md:h-8 mr-3" />
            Sincronizador de Subtítulos
          </h1>
          <p className="text-gray-400 mt-1 md:mt-2 text-sm md:text-base">
            Ajusta el tiempo de tus archivos SRT dinámicamente.
          </p>
        </div>
      </div>

      {/* Controles Centrales */}
      <div className="bg-[#151515] border border-gray-800 p-4 md:p-6 rounded-xl mb-6 flex flex-col md:flex-row items-center justify-between gap-4 shrink-0">
        <div className="flex items-center w-full md:w-auto">
          <label className="text-gray-400 font-bold mr-4 shrink-0">Segundos:</label>
          <input 
            type="number" 
            step="0.01"
            min="0"
            value={secondsInput}
            onChange={(e) => setSecondsInput(e.target.value)}
            className="bg-[#1E1E1E] text-white border border-[#BB86FC] rounded-md px-4 py-2 w-full md:w-32 focus:outline-none focus:ring-2 focus:ring-[#BB86FC]"
            placeholder="Ej: 1.20"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <button 
            onClick={() => syncSubtitles('backward')}
            className="flex items-center justify-center px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-md font-bold transition-colors"
            title="Resta tiempo al subtítulo"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Que aparezcan ANTES
          </button>
          <button 
            onClick={() => syncSubtitles('forward')}
            className="flex items-center justify-center px-4 py-2 bg-[#BB86FC] hover:bg-[#a06ce8] text-black rounded-md font-bold transition-colors"
            title="Suma tiempo al subtítulo"
          >
            Que aparezcan MÁS TARDE
            <ArrowRight className="w-4 h-4 ml-2" />
          </button>
        </div>
      </div>

      {/* Áreas de Texto */}
      <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
        
        {/* Entrada */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-gray-300 flex items-center">
              <FileText className="w-4 h-4 mr-2" /> Original
            </span>
            <button 
              onClick={() => setInputText("")}
              className="text-xs text-gray-500 hover:text-red-500 transition-colors"
            >
              Limpiar
            </button>
          </div>
          <textarea 
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Pega el contenido de tu archivo .srt aquí..."
            className="flex-1 bg-[#151515] border border-gray-800 rounded-xl p-4 text-gray-300 font-mono text-sm resize-none focus:outline-none focus:border-[#BB86FC]"
          />
        </div>

        {/* Salida */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-[#BB86FC] flex items-center">
              <Check className="w-4 h-4 mr-2" /> Corregido
            </span>
            <button 
              onClick={handleCopy}
              disabled={!outputText}
              className={`text-xs flex items-center transition-colors px-2 py-1 rounded ${isCopied ? 'bg-green-500/20 text-green-500' : 'text-gray-400 hover:text-white bg-gray-800'}`}
            >
              {isCopied ? <Check className="w-3 h-3 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
              {isCopied ? '¡Copiado!' : 'Copiar Texto'}
            </button>
          </div>
          <textarea 
            value={outputText}
            readOnly
            placeholder="Aquí aparecerá el resultado sincronizado..."
            className="flex-1 bg-[#151515] border border-gray-800 rounded-xl p-4 text-[#BB86FC] font-mono text-sm resize-none focus:outline-none"
          />
        </div>

      </div>
    </div>
  );
}