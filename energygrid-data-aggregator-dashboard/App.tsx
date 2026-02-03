
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  DeviceTelemetry, 
  AggregationReport, 
  FetchLog, 
  AggregatorState 
} from './types';
import { EnergyGridAggregator } from './services/energyGridService';
import StatsCard from './components/StatsCard';

const App: React.FC = () => {
  const [state, setState] = useState<AggregatorState>(AggregatorState.IDLE);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<DeviceTelemetry[]>([]);
  const [logs, setLogs] = useState<FetchLog[]>([]);
  const [isSimulation, setIsSimulation] = useState(true);
  
  const aggregatorRef = useRef<EnergyGridAggregator | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Scroll logs to bottom
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleProgress = useCallback((percent: number, log: FetchLog) => {
    setProgress(percent);
    setLogs(prev => [...prev, log].slice(-50)); // Keep last 50 logs
  }, []);

  const handleComplete = useCallback((finalResults: DeviceTelemetry[]) => {
    setResults(finalResults);
    setState(AggregatorState.COMPLETED);
    setLogs(prev => [...prev, {
      id: 'final',
      timestamp: Date.now(),
      message: 'Aggregation complete. 500 devices processed.',
      type: 'success'
    }]);
  }, []);

  const startAggregation = () => {
    if (state === AggregatorState.RUNNING) return;
    
    setResults([]);
    setProgress(0);
    setLogs([{
      id: 'start',
      timestamp: Date.now(),
      message: `Starting aggregation (Mode: ${isSimulation ? 'Simulation' : 'Live API'})...`,
      type: 'info'
    }]);
    
    aggregatorRef.current = new EnergyGridAggregator(
      500,
      handleProgress,
      handleComplete,
      isSimulation
    );
    
    setState(AggregatorState.RUNNING);
    aggregatorRef.current.start();
  };

  const stopAggregation = () => {
    aggregatorRef.current?.stop();
    setState(AggregatorState.IDLE);
  };

  const report = useMemo<AggregationReport>(() => {
    const online = results.filter(r => r.status === 'Online').length;
    const offline = results.length - online;
    const totalPower = results.reduce((acc, curr) => acc + parseFloat(curr.power), 0);
    
    return {
      totalDevices: results.length,
      onlineCount: online,
      offlineCount: offline,
      totalPowerKw: parseFloat(totalPower.toFixed(2)),
      averagePowerKw: results.length > 0 ? parseFloat((totalPower / results.length).toFixed(2)) : 0,
      startTime: Date.now()
    };
  }, [results]);

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold">EG</div>
            <h1 className="text-xl font-bold tracking-tight">EnergyGrid Aggregator</h1>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-500">Mode:</span>
              <button 
                onClick={() => !state.includes('RUNNING') && setIsSimulation(!isSimulation)}
                disabled={state === AggregatorState.RUNNING}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  isSimulation ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                } ${state === AggregatorState.RUNNING ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {isSimulation ? 'Simulation (No API Needed)' : 'Live (Localhost:3000)'}
              </button>
            </div>
            
            {state === AggregatorState.RUNNING ? (
              <button 
                onClick={stopAggregation}
                className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-md active:scale-95"
              >
                Stop Aggregator
              </button>
            ) : (
              <button 
                onClick={startAggregation}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-md active:scale-95"
              >
                {state === AggregatorState.COMPLETED ? 'Restart Aggregator' : 'Start Fetching'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 mt-8 space-y-8">
        {/* Progress Section */}
        <section className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              Aggregator Progress
              {state === AggregatorState.RUNNING && (
                <span className="inline-block w-2 h-2 bg-indigo-500 rounded-full animate-ping"></span>
              )}
            </h2>
            <span className="text-sm font-medium text-slate-500">{progress}% Complete</span>
          </div>
          <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
            <div 
              className="bg-indigo-600 h-full transition-all duration-500 ease-out" 
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <p className="mt-4 text-sm text-slate-500 italic">
            Fetching 500 devices in batches of 10. Rate limit: 1 request/second.
          </p>
        </section>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatsCard 
            label="Devices Processed" 
            value={report.totalDevices} 
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>}
          />
          <StatsCard 
            label="Avg. Power Generation" 
            value={`${report.averagePowerKw} kW`} 
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>}
          />
          <StatsCard 
            label="Online Status" 
            value={report.onlineCount} 
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>}
            trend={{ value: `${((report.onlineCount / (results.length || 1)) * 100).toFixed(1)}% Health`, isUp: true }}
          />
          <StatsCard 
            label="Total Generation" 
            value={`${report.totalPowerKw} kW`} 
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          />
        </div>

        {/* Dashboard Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Logs View */}
          <div className="lg:col-span-1 flex flex-col h-[500px] bg-slate-900 rounded-xl overflow-hidden shadow-lg">
            <div className="bg-slate-800 px-4 py-3 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-white text-sm font-semibold uppercase tracking-wider">Aggregation Logs</h3>
              <div className="flex gap-1">
                <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs">
              {logs.length === 0 && <p className="text-slate-500">Waiting to start...</p>}
              {logs.map((log) => (
                <div key={log.id} className="flex gap-2">
                  <span className="text-slate-500 shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                  <span className={`
                    ${log.type === 'error' ? 'text-rose-400' : ''}
                    ${log.type === 'success' ? 'text-emerald-400' : ''}
                    ${log.type === 'info' ? 'text-sky-400' : ''}
                    ${log.type === 'warning' ? 'text-amber-400' : ''}
                  `}>
                    {log.message}
                  </span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>

          {/* Table View */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[500px]">
             <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/50">
               <h3 className="font-semibold">Live Telemetry Data</h3>
               <div className="text-xs text-slate-500 bg-white px-2 py-1 border rounded-md shadow-xs">
                Showing last {Math.min(results.length, 500)} updates
               </div>
             </div>
             <div className="overflow-auto flex-1">
               <table className="w-full text-left border-collapse">
                 <thead className="sticky top-0 bg-slate-50 text-slate-500 text-xs uppercase font-semibold">
                   <tr>
                     <th className="px-6 py-3 border-b border-slate-200">Serial Number</th>
                     <th className="px-6 py-3 border-b border-slate-200">Current Power</th>
                     <th className="px-6 py-3 border-b border-slate-200">Status</th>
                     <th className="px-6 py-3 border-b border-slate-200">Last Updated</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100 text-sm">
                   {results.length === 0 ? (
                     <tr>
                       <td colSpan={4} className="px-6 py-12 text-center text-slate-400 italic">
                         No data collected yet. Start the aggregator to populate this table.
                       </td>
                     </tr>
                   ) : (
                     [...results].reverse().map((device) => (
                       <tr key={device.sn} className="hover:bg-slate-50/80 transition-colors">
                         <td className="px-6 py-4 font-medium text-slate-900">{device.sn}</td>
                         <td className="px-6 py-4 text-slate-600">{device.power}</td>
                         <td className="px-6 py-4">
                           <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                             device.status === 'Online' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                           }`}>
                             <span className={`w-1.5 h-1.5 rounded-full ${device.status === 'Online' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                             {device.status}
                           </span>
                         </td>
                         <td className="px-6 py-4 text-slate-500 text-xs">
                           {new Date(device.last_updated).toLocaleTimeString()}
                         </td>
                       </tr>
                     ))
                   )}
                 </tbody>
               </table>
             </div>
          </div>
        </div>
      </main>

      {/* Floating Status Bar */}
      {state === AggregatorState.RUNNING && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
           <div className="flex items-center gap-2">
             <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse"></div>
             <span className="text-sm font-medium">Processing Batch...</span>
           </div>
           <div className="h-4 w-px bg-slate-700"></div>
           <div className="text-sm text-slate-300">
             Estimated time remaining: <span className="text-white font-mono">{Math.ceil((500 - results.length) / 10)}s</span>
           </div>
        </div>
      )}
    </div>
  );
};

export default App;
