import React, { useState, useRef, useEffect } from 'react';
import { 
  Lock, 
  ArrowLeft,
  Plus,
  Search,
  Edit3,
  Trash2,
  Copy,
  Download, 
  Upload, 
  Database, 
  RefreshCw,
  Cloud,
  CloudUpload,
  CloudDownload,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  EyeOff,
  Layers,
  Image as ImageIcon,
  Check,
  ShieldCheck,
  Loader2,
  Smartphone,
  Printer,
  Tag,
  Sparkles,
  X
} from 'lucide-react';
import { AppConfig, Fossil, GitHubSyncConfig, GitHubSyncStatus } from '../types';
import { playDinoSound } from '../utils/data/audio';
import { optimizeAppConfigImages } from '../utils/imageCompressor';
import { readAndParseJsonFile } from '../utils/jsonImporter';
import { usePWAInstall } from '../utils/pwa';
import FossilPrintTemplate from './lib/FossilPrintTemplate';
import FossilLabelsPrintManager from './FossilLabelsPrintManager';
import { sortFossilsChronologically, parseFossilReference } from '../utils/chronology';
import { getRawProvenanceLocation, getRawDiscoveryDate } from '../utils/provenanceUtils';
import {
  getGitHubConfig,
  saveGitHubConfig,
  isGitHubConfigured,
  cleanGitHubToken,
  testGitHubConnection,
  fetchFromGitHub,
  pushToGitHub,
  DEFAULT_GITHUB_CONFIG,
  SyncStepId,
  SyncStepStatus
} from '../utils/githubSync';
import FossilDetailForm from './FossilDetailForm';
import CroppedImage from './CroppedImage';

interface AdminPageViewProps {
  config: AppConfig;
  onUpdateConfig: (newConfig: AppConfig) => Promise<void>;
  onImportConfig: (newConfig: AppConfig) => Promise<void>;
  onExitAdmin: () => void;
  onNavigateToMuseum: () => void;
  onNavigateToSheets?: () => void;
}

export default function AdminPageView({
  config,
  onUpdateConfig,
  onImportConfig,
  onExitAdmin,
  onNavigateToMuseum,
  onNavigateToSheets
}: AdminPageViewProps) {
  // 3 streamlined, focused tabs
  const [activeTab, setActiveTab] = useState<'fossils' | 'labels' | 'backup'>('fossils');

  // Fossil Management State
  const [fossilSearch, setFossilSearch] = useState('');
  const [fossilEraFilter, setFossilEraFilter] = useState<'all' | 'precambrian' | 'paleozoic' | 'mesozoic' | 'cenozoic'>('all');
  const [editingFossil, setEditingFossil] = useState<Fossil | null>(null);

  // GitHub Sync State
  const [githubConfig, setGithubConfig] = useState<GitHubSyncConfig>(DEFAULT_GITHUB_CONFIG);
  const [githubStatus, setGithubStatus] = useState<GitHubSyncStatus>({ state: 'idle', message: '' });
  const [showToken, setShowToken] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; details?: string } | null>(null);
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState(false);

  // 5-step detailed progress for GitHub Push
  const [syncSteps, setSyncSteps] = useState<Record<SyncStepId, { status: SyncStepStatus; label: string; error?: string }>>({
    1: { status: 'pending', label: '1. Vérification des données et identifiants' },
    2: { status: 'pending', label: '2. Encodage et calcul d\'intégrité du fichier' },
    3: { status: 'pending', label: '3. Connexion et authentification GitHub' },
    4: { status: 'pending', label: '4. Téléversement et enregistrement du commit' },
    5: { status: 'pending', label: '5. Validation en ligne & mise à jour locale' }
  });
  const [syncPercent, setSyncPercent] = useState<number>(0);
  const [syncOverallStatus, setSyncOverallStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');

  // JSON Import & Export State
  const [isImportingJson, setIsImportingJson] = useState(false);
  const [importProgressText, setImportProgressText] = useState<string>('');
  const [importProgressPercent, setImportProgressPercent] = useState<number>(0);
  const [isExportingJson, setIsExportingJson] = useState(false);

  // PWA Hook and State
  const { isInstalled, install: triggerPwaInstallHook } = usePWAInstall();
  const [pwaQuickNotice, setPwaQuickNotice] = useState<string | null>(null);

  // Print Fossil State
  const [fossilsToPrint, setFossilsToPrint] = useState<Fossil[] | null>(null);
  const [isBulkPrintModalOpen, setIsBulkPrintModalOpen] = useState(false);
  const [bulkPrintScope, setBulkPrintScope] = useState<'all' | 'filtered'>('all');
  const [bulkPrintOrder, setBulkPrintOrder] = useState<'chronological' | 'reference' | 'alphabetical'>('chronological');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load GitHub config on mount
  useEffect(() => {
    getGitHubConfig().then(saved => {
      setGithubConfig(saved);
      if (isGitHubConfigured(saved)) {
        setGithubStatus({
          state: 'idle',
          message: saved.lastSyncTime
            ? `Dernière synchronisation le ${new Date(saved.lastSyncTime).toLocaleDateString('fr-FR')} à ${new Date(saved.lastSyncTime).toLocaleTimeString('fr-FR')}`
            : 'Prêt pour la synchronisation'
        });
      }
    });
  }, []);

  // Filter fossils
  const filteredFossils = (config.fossils || []).filter(f => {
    if (!f) return false;
    const matchesSearch = 
      (f.title || '').toLowerCase().includes(fossilSearch.toLowerCase()) ||
      (f.reference || '').toLowerCase().includes(fossilSearch.toLowerCase()) ||
      (f.provenanceName || '').toLowerCase().includes(fossilSearch.toLowerCase()) ||
      (f.periodeDatation || '').toLowerCase().includes(fossilSearch.toLowerCase());
    
    if (fossilEraFilter === 'all') return matchesSearch;
    return matchesSearch && f.era === fossilEraFilter;
  });

  // Era counts
  const eraCounts = {
    total: config.fossils?.length || 0,
    precambrian: config.fossils?.filter(f => f.era === 'precambrian').length || 0,
    paleozoic: config.fossils?.filter(f => f.era === 'paleozoic').length || 0,
    mesozoic: config.fossils?.filter(f => f.era === 'mesozoic').length || 0,
    cenozoic: config.fossils?.filter(f => f.era === 'cenozoic').length || 0,
  };

  // Fossil CRUD Handlers
  const handleCreateNewFossil = () => {
    playDinoSound();
    const newFossil: Fossil = {
      id: `fossil_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      title: 'Nouveau Spécimen',
      era: fossilEraFilter === 'all' ? 'paleozoic' : fossilEraFilter,
      reference: '',
      dimensions: '',
      tailleEspece: '',
      poidsEspece: '',
      description: '',
      descImages: [],
      dietText: '',
      dietImages: [],
      leFossileText: '',
      leFossileImage: { url: '', scale: 1, posX: 0, posY: 0 },
      saviezVousText: '',
      saviezVousImage: { url: '/assets/mr-dna.png', scale: 1, posX: 0, posY: 0 },
      image: { url: '', scale: 1, posX: 0, posY: 0 },
      thumbnailImage: { url: '', scale: 1, posX: 0, posY: 0 },
      certificatImage: { url: '', scale: 1, posX: 0, posY: 0 },
      provenanceName: '',
      provenanceDate: '',
      dateDecouverte: '',
      periodeDatation: '',
      dateLieuAchat: '',
      prixAchat: '',
      lifespanPeriodStart: '',
      lifespanPeriodEnd: '',
      lifespanYears: '',
      lifespanDescription: '',
      provenanceCoords: { lat: 46.2276, lng: 2.2137 }
    };
    setEditingFossil(newFossil);
  };

  const handleSaveFossil = async (saved: Fossil) => {
    const cleanFossil: Fossil = {
      ...saved,
      thumbnailImage: saved.image ? { ...saved.image } : { url: '', scale: 1, posX: 0, posY: 0 },
      saviezVousImage: saved.saviezVousImage?.url ? saved.saviezVousImage : { url: '/assets/mr-dna.png', scale: 1, posX: 0, posY: 0 }
    };
    const exists = config.fossils.some(f => f.id === cleanFossil.id);
    let updatedList = exists 
      ? config.fossils.map(f => f.id === cleanFossil.id ? cleanFossil : f)
      : [...config.fossils, cleanFossil];
    updatedList = sortFossilsChronologically(updatedList);

    // Mirror to technical sheets
    const hasTechSheet = config.technicalSheets.some(s => s.id === cleanFossil.id);
    const techSheetData = {
      id: cleanFossil.id,
      fossilName: cleanFossil.title,
      fossilImage: cleanFossil.leFossileImage?.url ? cleanFossil.leFossileImage : (cleanFossil.thumbnailImage?.url ? cleanFossil.thumbnailImage : cleanFossil.image),
      provenanceDate: getRawProvenanceLocation(cleanFossil),
      dateDecouverte: getRawDiscoveryDate(cleanFossil),
      periodeDatation: cleanFossil.periodeDatation || "",
      dateLieuAchat: cleanFossil.dateLieuAchat || "",
      prixAchat: cleanFossil.prixAchat || "",
      certificatImage: cleanFossil.certificatImage || { url: '', scale: 1, posX: 0, posY: 0 }
    };

    let updatedSheets = hasTechSheet
      ? config.technicalSheets.map(s => s.id === saved.id ? techSheetData : s)
      : [...config.technicalSheets, techSheetData];

    await onUpdateConfig({
      ...config,
      fossils: updatedList,
      technicalSheets: updatedSheets
    });

    setEditingFossil(null);
    alert("✅ Spécimen enregistré avec succès !");
  };

  const handleDeleteFossil = async (fossilId: string) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer définitivement ce spécimen ?")) {
      return;
    }
    const updatedFossils = config.fossils.filter(f => f.id !== fossilId);
    const updatedSheets = config.technicalSheets.filter(s => s.id !== fossilId);
    await onUpdateConfig({
      ...config,
      fossils: updatedFossils,
      technicalSheets: updatedSheets
    });
    setEditingFossil(null);
    alert("🗑️ Spécimen supprimé.");
  };

  const handleDuplicateFossil = async (f: Fossil) => {
    playDinoSound();
    const mainImg = f.image ? { ...f.image } : { url: '', scale: 1, posX: 0, posY: 0 };
    const duplicated: Fossil = {
      ...f,
      id: `fossil_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      title: `${f.title} (Copie)`,
      image: mainImg,
      thumbnailImage: { ...mainImg },
      saviezVousImage: f.saviezVousImage?.url ? f.saviezVousImage : { url: '/assets/mr-dna.png', scale: 1, posX: 0, posY: 0 }
    };
    const updatedFossils = sortFossilsChronologically([...config.fossils, duplicated]);
    const techSheetData = {
      id: duplicated.id,
      fossilName: duplicated.title,
      fossilImage: duplicated.leFossileImage || duplicated.thumbnailImage || duplicated.image,
      provenanceDate: getRawProvenanceLocation(duplicated),
      dateDecouverte: getRawDiscoveryDate(duplicated),
      periodeDatation: duplicated.periodeDatation || "",
      dateLieuAchat: duplicated.dateLieuAchat || "",
      prixAchat: duplicated.prixAchat || "",
      certificatImage: duplicated.certificatImage || { url: '', scale: 1, posX: 0, posY: 0 }
    };
    await onUpdateConfig({
      ...config,
      fossils: updatedFossils,
      technicalSheets: [...config.technicalSheets, techSheetData]
    });
    alert("📋 Spécimen dupliqué avec succès !");
  };

  // Test GitHub Connection
  const handleTestGitHub = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await testGitHubConnection(githubConfig);
      setTestResult({
        success: res.success,
        message: res.message,
        details: res.authenticatedUser ? `Connecté sous @${res.authenticatedUser}` : undefined
      });
      if (res.success) {
        playDinoSound();
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `Erreur de communication : ${err.message}`
      });
    } finally {
      setIsTesting(false);
    }
  };

  // Save GitHub Config
  const handleSaveGitHubConfig = async () => {
    const cleaned = {
      ...githubConfig,
      token: cleanGitHubToken(githubConfig.token || ''),
      owner: githubConfig.owner.trim(),
      repo: githubConfig.repo.trim(),
      branch: (githubConfig.branch || 'main').trim()
    };
    await saveGitHubConfig(cleaned);
    setGithubConfig(cleaned);
    setSaveSuccessNotice(true);
    setTimeout(() => setSaveSuccessNotice(false), 3000);
  };

  // Push to GitHub with full live progress
  const handlePushToGitHub = async () => {
    if (!githubConfig.owner?.trim() || !githubConfig.repo?.trim()) {
      alert("Veuillez d'abord renseigner le compte GitHub et le nom du dépôt.");
      return;
    }
    if (!githubConfig.token?.trim()) {
      alert("Veuillez renseigner votre Token GitHub (PAT) pour pouvoir enregistrer en ligne.");
      return;
    }

    setIsPushing(true);
    setSyncOverallStatus('running');
    setSyncPercent(5);
    setSyncMessage('Démarrage de la synchronisation...');
    
    // Reset steps to pending
    setSyncSteps({
      1: { status: 'running', label: '1. Vérification des données et identifiants' },
      2: { status: 'pending', label: '2. Encodage et calcul d\'intégrité du fichier' },
      3: { status: 'pending', label: '3. Connexion et authentification GitHub' },
      4: { status: 'pending', label: '4. Téléversement et enregistrement du commit' },
      5: { status: 'pending', label: '5. Validation en ligne & mise à jour locale' }
    });

    try {
      const result = await pushToGitHub(
        config,
        githubConfig,
        undefined,
        (stepId, status, percent, label, errorDetail) => {
          setSyncPercent(percent);
          const safeLabel = typeof label === 'string' ? label : String(label || '');
          const safeError = errorDetail
            ? (typeof errorDetail === 'string' ? errorDetail : JSON.stringify(errorDetail))
            : undefined;

          setSyncSteps(prev => ({
            ...prev,
            [stepId]: {
              status,
              label: `${stepId}. ${safeLabel}`,
              error: safeError
            }
          }));
          if (status === 'error') {
            setSyncMessage(safeError || safeLabel || 'Erreur lors de l\'étape');
          } else {
            setSyncMessage(safeLabel);
          }
        }
      );

      if (result.success) {
        setSyncOverallStatus('success');
        setSyncPercent(100);
        setSyncMessage('🎉 Synchronisation terminée avec succès sur GitHub !');
        playDinoSound();
        const updated = {
          ...githubConfig,
          lastSyncTime: Date.now(),
          lastCommitSha: result.sha
        };
        await saveGitHubConfig(updated);
        setGithubConfig(updated);
        setGithubStatus({
          state: 'success',
          message: `Synchronisé le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`
        });
      } else {
        setSyncOverallStatus('error');
        const errText = typeof result.error === 'string' ? result.error : (result.error ? JSON.stringify(result.error) : 'Erreur lors de la synchronisation.');
        setSyncMessage(errText);
      }
    } catch (err: any) {
      setSyncOverallStatus('error');
      setSyncMessage(String(err?.message || 'Échec de la connexion à GitHub.'));
    } finally {
      setIsPushing(false);
    }
  };

  // Pull from GitHub
  const handlePullFromGitHub = async () => {
    if (!window.confirm("Voulez-vous charger les données depuis GitHub ? Cela remplacera la collection actuellement chargée sur cet écran.")) {
      return;
    }
    setIsPulling(true);
    try {
      const res = await fetchFromGitHub(githubConfig);
      if (res.success && res.config) {
        await onImportConfig(res.config);
        playDinoSound();
        alert("✅ Collection mise à jour avec succès depuis GitHub !");
      } else {
        alert(`❌ Impossible de récupérer les données : ${res.error || 'Erreur inconnue'}`);
      }
    } catch (err: any) {
      alert(`❌ Erreur : ${err.message}`);
    } finally {
      setIsPulling(false);
    }
  };

  // Export JSON file (automatically compressed and optimized)
  const handleExportJSON = async () => {
    setIsExportingJson(true);
    try {
      playDinoSound();
      const optimized = await optimizeAppConfigImages(config);
      const dataStr = JSON.stringify(optimized, null, 2);
      const blob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fossiles_sauvegarde_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.warn("Export optimization fallback:", err);
      const dataStr = JSON.stringify(config, null, 2);
      const blob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fossiles_sauvegarde_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setIsExportingJson(false);
    }
  };

  // Import JSON file with auto-repair
  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImportingJson(true);
    setImportProgressText('Initialisation de la lecture du fichier...');
    setImportProgressPercent(5);

    try {
      const result = await readAndParseJsonFile(file, (percent, statusText) => {
        setImportProgressPercent(percent);
        setImportProgressText(statusText);
      });

      if (result.success && result.config) {
        await onImportConfig(result.config);
        playDinoSound();
        const msg = result.isRepaired
          ? `✅ Fichier volumineux récupéré et réparé avec succès !\n${result.recoveredCount || 0} fossiles restaurés et optimisés.`
          : `✅ Sauvegarde importée avec succès (${result.recoveredCount || 0} fossiles) !`;
        alert(msg);
      } else {
        alert(`❌ Erreur d'importation : ${result.error || 'Fichier invalide.'}`);
      }
    } catch (err: any) {
      alert(`❌ Erreur lors du traitement du fichier : ${err.message}`);
    } finally {
      setIsImportingJson(false);
      setImportProgressText('');
      setImportProgressPercent(0);
      e.target.value = '';
    }
  };

  // Handle PWA Installation trigger
  const handlePwaInstallAction = async () => {
    playDinoSound();
    const result = await triggerPwaInstallHook();
    if (result === 'accepted') {
      setPwaQuickNotice("✅ Application PWA installée avec succès sur votre appareil !");
    } else if (result === 'opened_top') {
      setPwaQuickNotice("🚀 Ouverture dans Chrome pour afficher la boîte de dialogue d'installation.");
    } else if (result === 'dismissed') {
      setPwaQuickNotice("Installation annulée.");
    } else {
      setPwaQuickNotice("Demande d'installation envoyée au navigateur.");
    }
  };

  // Handle printing a single fossil sheet
  const handlePrintFossil = (fossil: Fossil) => {
    playDinoSound();
    setFossilsToPrint([fossil]);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Handle bulk print
  const handleExecuteBulkPrint = (
    scope: 'all' | 'filtered' = bulkPrintScope,
    order: 'chronological' | 'reference' | 'alphabetical' = bulkPrintOrder
  ) => {
    playDinoSound();
    let target = scope === 'filtered' ? filteredFossils : config.fossils;
    if (order === 'reference') {
      target = [...target].sort((a, b) => {
        const parsedA = parseFossilReference(a.reference);
        const parsedB = parseFossilReference(b.reference);
        if (parsedA.prefix === parsedB.prefix && parsedA.num !== 999999) {
          return parsedA.num - parsedB.num;
        }
        return (a.reference || '').localeCompare(b.reference || '');
      });
    } else if (order === 'alphabetical') {
      target = [...target].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else {
      target = sortFossilsChronologically(target);
    }

    setFossilsToPrint(target);
    setIsBulkPrintModalOpen(false);

    setTimeout(() => {
      window.print();
    }, 300);
  };

  // If currently editing a fossil, show the full edit form
  if (editingFossil) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center justify-between bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <button
              onClick={() => {
                playDinoSound();
                setEditingFossil(null);
              }}
              className="flex items-center gap-2 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm transition"
            >
              <ArrowLeft className="w-4 h-4" /> Retour à la liste des fossiles
            </button>
            <span className="text-xs font-mono text-yellow-500 uppercase tracking-wider font-bold">
              Édition : {editingFossil.title || 'Nouveau spécimen'}
            </span>
          </div>

          <FossilDetailForm
            fossil={editingFossil}
            onSave={handleSaveFossil}
            onDelete={editingFossil.title ? () => handleDeleteFossil(editingFossil.id) : undefined}
            onCancel={() => {
              playDinoSound();
              setEditingFossil(null);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-yellow-600 selection:text-slate-950 font-sans pb-24">
      {/* TOP HEADER */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-yellow-500">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-white tracking-wide">
                  Espace d'Administration
                </h1>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-700/50 font-semibold">
                  Mode Éditeur Actif
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Conservatoire des Spécimens Fossiles • {eraCounts.total} spécimens enregistrés
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">

            <button
              onClick={() => {
                playDinoSound();
                onNavigateToMuseum();
              }}
              className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs uppercase tracking-wider transition shadow-lg shadow-yellow-600/20 active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Revenir à l'Exposition
            </button>

            <button
              onClick={() => {
                playDinoSound();
                onExitAdmin();
              }}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-rose-950 hover:text-rose-300 hover:border-rose-800/50 border border-slate-700 text-slate-300 px-3 py-2 rounded-xl text-xs transition cursor-pointer"
              title="Verrouiller et quitter l'administration"
            >
              <Lock className="w-3.5 h-3.5" /> Quitter
            </button>
          </div>
        </div>

        {/* 3 CLEAN NAVIGATION TABS */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex overflow-x-auto gap-2 border-t border-slate-800/60 pt-2 pb-2">
          <button
            onClick={() => { playDinoSound(); setActiveTab('fossils'); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition whitespace-nowrap cursor-pointer ${
              activeTab === 'fossils'
                ? 'bg-yellow-600/20 text-yellow-400 border border-yellow-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
            }`}
          >
            <Layers className="w-4 h-4 text-yellow-500" />
            1. Collection des Spécimens ({eraCounts.total})
          </button>

          <button
            onClick={() => { playDinoSound(); setActiveTab('labels'); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition whitespace-nowrap cursor-pointer ${
              activeTab === 'labels'
                ? 'bg-yellow-600/20 text-yellow-400 border border-yellow-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
            }`}
          >
            <Tag className="w-4 h-4 text-amber-400" />
            2. Planches d'Étiquettes (7×3 & 5,5×3 cm)
          </button>

          <button
            onClick={() => { playDinoSound(); setActiveTab('backup'); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition whitespace-nowrap cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-yellow-600/20 text-yellow-400 border border-yellow-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
            }`}
          >
            <Cloud className="w-4 h-4 text-sky-400" />
            3. Sauvegarde & Synchronisation (GitHub, JSON, PWA)
            {githubConfig.owner && githubConfig.repo ? (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            ) : null}
          </button>
        </div>
      </header>

      {/* HIDDEN JSON FILE INPUT FOR RESTORATION */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImportFileChange}
        accept=".json"
        className="hidden"
      />

      {/* MAIN CONTENT AREA */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        
        {/* ========================================================= */}
        {/* TAB 1: GESTION DES FOSSILES */}
        {/* ========================================================= */}
        {activeTab === 'fossils' && (
          <div className="space-y-6">
            {/* STATS COUNTERS */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex flex-col justify-between">
                <span className="text-[11px] font-mono text-slate-400 uppercase">Total Spécimens</span>
                <span className="text-2xl font-bold text-white">{eraCounts.total}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex flex-col justify-between">
                <span className="text-[11px] font-mono text-teal-400 uppercase">Précambrien</span>
                <span className="text-2xl font-bold text-teal-300">{eraCounts.precambrian}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex flex-col justify-between">
                <span className="text-[11px] font-mono text-emerald-400 uppercase">Paléozoïque</span>
                <span className="text-2xl font-bold text-emerald-300">{eraCounts.paleozoic}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex flex-col justify-between">
                <span className="text-[11px] font-mono text-amber-400 uppercase">Mésozoïque</span>
                <span className="text-2xl font-bold text-amber-300">{eraCounts.mesozoic}</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex flex-col justify-between col-span-2 sm:col-span-1">
                <span className="text-[11px] font-mono text-cyan-400 uppercase">Cénozoïque</span>
                <span className="text-2xl font-bold text-cyan-300">{eraCounts.cenozoic}</span>
              </div>
            </div>

            {/* CONTROLS BAR: SEARCH, ERA FILTER & ADD */}
            <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex flex-1 items-center gap-3 w-full">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fossilSearch}
                    onChange={(e) => setFossilSearch(e.target.value)}
                    placeholder="Rechercher par nom, époque, lieu de provenance..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-yellow-600"
                  />
                  {fossilSearch && (
                    <button
                      onClick={() => setFossilSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
                    >
                      Effacer
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 p-1 rounded-xl text-xs overflow-x-auto">
                  {(['all', 'precambrian', 'paleozoic', 'mesozoic', 'cenozoic'] as const).map(era => (
                    <button
                      key={era}
                      onClick={() => setFossilEraFilter(era)}
                      className={`px-3 py-1.5 rounded-lg font-medium capitalize transition whitespace-nowrap cursor-pointer ${
                        fossilEraFilter === era
                          ? 'bg-yellow-600 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {era === 'all' ? 'Toutes les ères' : era}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <button
                  onClick={() => {
                    playDinoSound();
                    setIsBulkPrintModalOpen(true);
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-slate-950 font-extrabold px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider transition shadow-lg shadow-amber-900/30 active:scale-95 cursor-pointer whitespace-nowrap"
                  title="Imprimer toutes les fiches A4 / exporter en 1 seul document PDF"
                >
                  <Printer className="w-4 h-4 text-slate-950" />
                  <span>Imprimer toutes les fiches ({config.fossils.length} PDF)</span>
                </button>

                <button
                  onClick={() => {
                    playDinoSound();
                    setActiveTab('labels');
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 bg-yellow-600/20 hover:bg-yellow-600/30 text-yellow-400 border border-yellow-500/40 font-bold px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider transition active:scale-95 cursor-pointer whitespace-nowrap"
                  title="Imprimer des étiquettes (7×3 cm et 5,5×3 cm) regroupées sur feuille A4"
                >
                  <Tag className="w-4 h-4 text-yellow-500" /> Étiquettes (7×3 & 5,5×3 cm)
                </button>

                <button
                  onClick={handleCreateNewFossil}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider transition shadow-lg shadow-emerald-600/20 active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" /> Ajouter un Spécimen
                </button>
              </div>
            </div>

            {/* FOSSILS LIST / TABLE */}
            {filteredFossils.length === 0 ? (
              <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-12 text-center space-y-4">
                <Layers className="w-12 h-12 text-slate-600 mx-auto" />
                <h3 className="text-base font-semibold text-slate-300">Aucun spécimen trouvé</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Aucun fossile ne correspond à vos filtres actuels. Essayez de réinitialiser la recherche ou créez un nouveau spécimen.
                </p>
                <button
                  onClick={handleCreateNewFossil}
                  className="inline-flex items-center gap-2 bg-yellow-600 hover:bg-yellow-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs uppercase tracking-wider"
                >
                  <Plus className="w-4 h-4" /> Créer un spécimen maintenant
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFossils.map((fossil) => {
                  const displayImg = fossil.image?.url ? fossil.image : (fossil.leFossileImage?.url ? fossil.leFossileImage : fossil.thumbnailImage);
                  
                  return (
                    <div
                      key={fossil.id}
                      className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition-all space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        {/* HEADER: ERA BADGE & TITLE */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-bold ${
                              fossil.era === 'precambrian' ? 'bg-teal-950 text-teal-400 border border-teal-800' :
                              fossil.era === 'paleozoic' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
                              fossil.era === 'mesozoic' ? 'bg-amber-950 text-amber-400 border border-amber-800' :
                              'bg-cyan-950 text-cyan-400 border border-cyan-800'
                            }`}>
                              {fossil.era}
                            </span>
                            <h3 className="text-base font-bold text-white mt-1 leading-tight line-clamp-1">
                              {fossil.title || 'Sans titre'}
                            </h3>
                            {fossil.reference && (
                              <p className="text-xs text-slate-400 font-mono line-clamp-1">
                                {fossil.reference}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* IMAGE PREVIEW */}
                        <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center relative">
                          {displayImg?.url ? (
                            <CroppedImage
                              settings={displayImg}
                              alt={fossil.title}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <div className="text-slate-600 text-xs flex flex-col items-center gap-1">
                              <ImageIcon className="w-6 h-6" />
                              <span>Aucune photo</span>
                            </div>
                          )}
                        </div>

                        {/* METADATA */}
                        <div className="text-[11px] text-slate-400 space-y-1 bg-slate-950/60 p-2.5 rounded-xl border border-slate-850">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Période :</span>
                            <span className="font-medium text-slate-300 line-clamp-1">
                              {fossil.periodeDatation || fossil.lifespanPeriodStart || 'Non renseignée'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Provenance :</span>
                            <span className="font-medium text-slate-300 line-clamp-1">
                              {fossil.provenanceName || 'Non renseignée'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* ACTION BUTTONS */}
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                        <button
                          onClick={() => {
                            playDinoSound();
                            setEditingFossil(fossil);
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 bg-yellow-600 hover:bg-yellow-500 text-slate-950 font-bold py-2 rounded-xl text-xs transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Modifier
                        </button>

                        <button
                          onClick={() => handlePrintFossil(fossil)}
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-yellow-400 border border-slate-700 hover:border-yellow-600/50 rounded-xl text-xs transition cursor-pointer"
                          title="Imprimer la fiche de ce fossile (A4 / PDF)"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        
                        <button
                          onClick={() => handleDuplicateFossil(fossil)}
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs transition cursor-pointer"
                          title="Dupliquer ce fossile"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteFossil(fossil.id)}
                          className="p-2 bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 border border-slate-700 hover:border-rose-800/50 rounded-xl text-xs transition cursor-pointer"
                          title="Supprimer ce fossile"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: LABELS PRINTING (7x3 cm & 5.5x3 cm) */}
        {/* ========================================================= */}
        {activeTab === 'labels' && (
          <FossilLabelsPrintManager
            fossils={config.fossils}
            onBackToFossils={() => setActiveTab('fossils')}
          />
        )}

        {/* ========================================================= */}
        {/* TAB 3: SAUVEGARDE & SYNCHRONISATION (GITHUB, JSON, PWA) */}
        {/* ========================================================= */}
        {activeTab === 'backup' && (
          <div className="space-y-8 max-w-5xl mx-auto">
            
            {/* SECTION 1: SYNCHRONISATION GITHUB CLOUD */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-sky-500/10 border border-sky-500/30 rounded-2xl text-sky-400">
                    <Cloud className="w-8 h-8" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">
                      Enregistrement en Ligne (GitHub Cloud)
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Synchronisez automatiquement et de manière permanente toute votre exposition sur votre dépôt GitHub.
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  {githubConfig.lastSyncTime ? (
                    <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-3 py-1.5 rounded-full inline-block">
                      Dernière synchro : {new Date(githubConfig.lastSyncTime).toLocaleDateString('fr-FR')} à {new Date(githubConfig.lastSyncTime).toLocaleTimeString('fr-FR')}
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono text-amber-400 bg-amber-950/60 border border-amber-800/60 px-3 py-1.5 rounded-full inline-block">
                      Pas encore synchronisé
                    </span>
                  )}
                </div>
              </div>

              {/* ACTION BUTTON: PUSH TO GITHUB */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handlePushToGitHub}
                  disabled={isPushing}
                  className={`flex-1 flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-4 px-6 rounded-2xl text-sm uppercase tracking-wider transition shadow-xl shadow-emerald-600/20 active:scale-98 cursor-pointer ${
                    isPushing ? 'opacity-70 cursor-not-allowed pointer-events-none' : ''
                  }`}
                >
                  {isPushing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Synchronisation en cours... ({syncPercent}%)
                    </>
                  ) : (
                    <>
                      <CloudUpload className="w-5 h-5" />
                      Enregistrer tout sur GitHub maintenant
                    </>
                  )}
                </button>

                <button
                  onClick={handlePullFromGitHub}
                  disabled={isPulling || isPushing}
                  className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 py-4 px-6 rounded-2xl text-xs uppercase tracking-wider font-semibold transition cursor-pointer"
                >
                  {isPulling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudDownload className="w-4 h-4 text-sky-400" />
                  )}
                  Charger depuis GitHub
                </button>
              </div>

              {/* LIVE STEP BY STEP VALIDATION DISPLAY */}
              {(syncOverallStatus !== 'idle' || isPushing) && (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                      {syncOverallStatus === 'running' && <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />}
                      {syncOverallStatus === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      {syncOverallStatus === 'error' && <XCircle className="w-4 h-4 text-rose-400" />}
                      Progression de l'Enregistrement ({syncPercent}%)
                    </span>
                    <span className="text-xs font-mono text-slate-400">{syncMessage}</span>
                  </div>

                  {/* PROGRESS BAR */}
                  <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
                    <div
                      className={`h-full transition-all duration-300 ${
                        syncOverallStatus === 'error' ? 'bg-rose-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${syncPercent}%` }}
                    />
                  </div>

                  {/* 5 DETAILED STEPS */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2">
                    {([1, 2, 3, 4, 5] as SyncStepId[]).map((stepId) => {
                      const step = syncSteps?.[stepId] || { status: 'pending', label: `Étape ${stepId}` };
                      const status = step.status || 'pending';
                      const label = typeof step.label === 'string' ? step.label : String(step.label || '');
                      const error = step.error ? (typeof step.error === 'string' ? step.error : JSON.stringify(step.error)) : undefined;

                      return (
                        <div
                          key={stepId}
                          className={`p-3 rounded-xl border text-xs space-y-1 transition ${
                            status === 'success'
                              ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                              : status === 'running'
                              ? 'bg-sky-950/50 border-sky-600/70 text-sky-200 animate-pulse'
                              : status === 'error'
                              ? 'bg-rose-950/50 border-rose-700/70 text-rose-200'
                              : 'bg-slate-900/60 border-slate-800 text-slate-500'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span>Étape {stepId}</span>
                            {status === 'success' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                            {status === 'running' && <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin" />}
                            {status === 'error' && <XCircle className="w-3.5 h-3.5 text-rose-400" />}
                          </div>
                          <p className="text-[11px] leading-tight opacity-90 break-words">
                            {label || `Étape ${stepId}`}
                          </p>
                          {error && (
                            <p className="text-[10px] text-rose-400 font-mono mt-1 break-words">
                              {error}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* GITHUB REPOSITORY CONFIGURATION FORM */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <Database className="w-4 h-4 text-sky-400" />
                    Configuration du Dépôt GitHub
                  </h3>
                  {saveSuccessNotice && (
                    <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold animate-fade-in">
                      <Check className="w-3.5 h-3.5" /> Paramètres enregistrés !
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Nom d'utilisateur ou Organisation GitHub :
                    </label>
                    <input
                      type="text"
                      value={githubConfig.owner}
                      onChange={(e) => setGithubConfig({ ...githubConfig, owner: e.target.value })}
                      placeholder="Ex: fabienpiazza"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-yellow-600 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Nom du Dépôt (Repository) :
                    </label>
                    <input
                      type="text"
                      value={githubConfig.repo}
                      onChange={(e) => setGithubConfig({ ...githubConfig, repo: e.target.value })}
                      placeholder="Ex: conservatoire-fossiles"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-yellow-600 font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-300">
                        GitHub Token (Personal Access Token avec permission 'repo') :
                      </label>
                      <a
                        href="https://github.com/settings/tokens/new?scopes=repo&description=Conservatoire+Fossiles+Sync"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-yellow-500 hover:underline flex items-center gap-1"
                      >
                        Créer un token en 1 clic <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="relative">
                      <input
                        type={showToken ? 'text' : 'password'}
                        value={githubConfig.token}
                        onChange={(e) => setGithubConfig({ ...githubConfig, token: e.target.value })}
                        placeholder="ghp_... ou github_pat_..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-yellow-600 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowToken(!showToken)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Branche cible (Défaut : main) :
                    </label>
                    <input
                      type="text"
                      value={githubConfig.branch || 'main'}
                      onChange={(e) => setGithubConfig({ ...githubConfig, branch: e.target.value })}
                      placeholder="main"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-yellow-600 font-mono"
                    />
                  </div>
                </div>

                {/* TEST RESULT MESSAGE */}
                {testResult && (
                  <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                    testResult.success 
                      ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                      : 'bg-rose-950/60 border-rose-700/60 text-rose-300'
                  }`}>
                    {testResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold">{testResult.message}</p>
                      {testResult.details && <p className="text-[11px] opacity-80 mt-0.5">{testResult.details}</p>}
                    </div>
                  </div>
                )}

                {/* BUTTONS: TEST & SAVE */}
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    onClick={handleTestGitHub}
                    disabled={isTesting}
                    className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                  >
                    {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-sky-400" />}
                    Tester la connexion maintenant
                  </button>

                  <button
                    onClick={handleSaveGitHubConfig}
                    className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs uppercase tracking-wider transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Enregistrer les paramètres
                  </button>
                </div>
              </div>
            </div>

            {/* SECTION 2: SAUVEGARDES LOCALES (FICHIERS JSON) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
                <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-2xl text-yellow-500">
                  <Database className="w-8 h-8" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Sauvegardes et Fichiers Locaux (JSON)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Téléchargez ou restaurez l'intégralité de vos spécimens sous forme de fichier JSON sécurisé sur votre ordinateur.
                  </p>
                </div>
              </div>

              {/* IMPORT/EXPORT REAL-TIME PROGRESS BANNER */}
              {(isImportingJson || isExportingJson) && (
                <div className="p-4 bg-sky-950/60 border border-sky-600/70 rounded-xl space-y-2 text-sky-200 animate-pulse">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
                      {isImportingJson ? 'Importation & Décompression en cours...' : 'Optimisation & Téléchargement du JSON...'}
                    </span>
                    {isImportingJson && importProgressPercent > 0 && (
                      <span className="font-mono">{importProgressPercent}%</span>
                    )}
                  </div>
                  {isImportingJson && importProgressText && (
                    <p className="text-[11px] text-sky-300 opacity-90">{importProgressText}</p>
                  )}
                  {isImportingJson && importProgressPercent > 0 && (
                    <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-sky-400 h-full transition-all duration-300"
                        style={{ width: `${importProgressPercent}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  onClick={handleExportJSON}
                  disabled={isExportingJson || isImportingJson}
                  className="flex flex-col items-center text-center gap-3 bg-slate-950 border border-slate-800 hover:border-yellow-500/50 p-6 rounded-2xl transition group cursor-pointer disabled:opacity-50"
                >
                  {isExportingJson ? (
                    <Loader2 className="w-8 h-8 text-yellow-500 animate-spin" />
                  ) : (
                    <Download className="w-8 h-8 text-yellow-500 group-hover:scale-110 transition" />
                  )}
                  <div>
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">
                      {isExportingJson ? 'Optimisation en cours...' : 'Télécharger une Sauvegarde'}
                    </h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Export complet et optimisé de toutes les fiches, textes, photos et certificats (.json)
                    </p>
                  </div>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isExportingJson || isImportingJson}
                  className="flex flex-col items-center text-center gap-3 bg-slate-950 border border-slate-800 hover:border-sky-500/50 p-6 rounded-2xl transition group cursor-pointer disabled:opacity-50"
                >
                  {isImportingJson ? (
                    <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
                  ) : (
                    <Upload className="w-8 h-8 text-sky-400 group-hover:scale-110 transition" />
                  )}
                  <div>
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">
                      {isImportingJson ? 'Importation en cours...' : 'Restaurer une Sauvegarde'}
                    </h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Importer et restaurer un fichier .json de sauvegarde depuis votre appareil
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* SECTION 3: APPLICATION MOBILE & ORDINATEUR (PWA) */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 border border-amber-500/40 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-400">
                    <Smartphone className="w-8 h-8" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">
                      Installation de l'Application (PWA)
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Installez l'application officielle autonome sur votre appareil (Android, iPhone, PC Windows, Mac, tablette) pour un accès direct avec icône sur l'écran d'accueil et consultation hors-ligne.
                    </p>
                  </div>
                </div>
                <span className={`text-xs font-mono font-bold px-3 py-1 rounded-full border ${
                  isInstalled
                    ? 'bg-emerald-950 text-emerald-400 border-emerald-700/60'
                    : 'bg-amber-950 text-amber-400 border-amber-700/60'
                }`}>
                  {isInstalled ? '✓ Déjà Installée' : '● Prête à être installée'}
                </span>
              </div>

              {pwaQuickNotice && (
                <div className="p-3.5 bg-emerald-950/60 border border-emerald-600/70 rounded-xl text-emerald-200 text-xs font-semibold flex items-center justify-between">
                  <span>{pwaQuickNotice}</span>
                  <button 
                    onClick={() => setPwaQuickNotice(null)}
                    className="text-slate-400 hover:text-white text-[11px] underline ml-2 cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* ACTION BUTTON */}
              <div className="pt-2">
                <button
                  id="btn-install-pwa"
                  onClick={handlePwaInstallAction}
                  className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black p-5 rounded-2xl text-sm uppercase tracking-wider transition shadow-xl shadow-yellow-500/20 active:scale-95 cursor-pointer border border-yellow-300/40"
                >
                  <Download className="w-6 h-6 stroke-[2.5]" />
                  <span>{isInstalled ? "APPLICATION DÉJÀ INSTALLÉE (PWA)" : "INSTALLER L'APPLICATION SUR CET APPAREIL (PWA)"}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-[11px] text-slate-400">
                <div className="bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                  <span className="font-bold text-amber-300 block mb-0.5">📱 Sur Smartphone & Tablette</span>
                  Sur Android (Chrome) ou iPhone (Safari "Ajouter à l'écran d'accueil"), l'app se lance en plein écran comme une application native.
                </div>
                <div className="bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                  <span className="font-bold text-amber-300 block mb-0.5">💻 Sur PC & Mac</span>
                  Dans Chrome ou Edge, cliquez sur l'icône d'installation dans la barre d'adresse pour créer un raccourci direct sur votre bureau.
                </div>
              </div>
            </div>

            {/* SECTION 4: ZONE DE RÉINITIALISATION */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-white">Zone de Réinitialisation</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Permet d'effacer la collection locale sur cet appareil si vous souhaitez repartir d'une base vierge.
                  </p>
                </div>
                <button
                  onClick={async () => {
                    if (window.confirm("⚠️ Attention : Voulez-vous vraiment effacer tous les fossiles et repartir de zéro ? Pensez à exporter une sauvegarde avant !")) {
                      if (window.confirm("⚠️ Confirmation finale : toutes les fiches non sauvegardées sur GitHub ou en fichier JSON seront définitivement perdues. Continuer ?")) {
                        await onUpdateConfig({
                          ...config,
                          fossils: [],
                          technicalSheets: []
                        });
                        alert("Base réinitialisée.");
                      }
                    }
                  }}
                  className="bg-rose-950 hover:bg-rose-900 border border-rose-700 text-rose-300 font-bold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider transition whitespace-nowrap cursor-pointer"
                >
                  Vider la collection locale
                </button>
              </div>
            </div>

          </div>
        )}
      </main>

      {/* MODAL IMPRESSION GROUPÉE DE TOUTES LES FICHES A4 / PDF */}
      {isBulkPrintModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-yellow-600/40 rounded-3xl max-w-lg w-full p-6 space-y-6 shadow-2xl animate-fade-in text-slate-100">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white font-serif uppercase tracking-wider">
                    Impression Groupée des Fiches (PDF)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Générez et imprimez l'ensemble des fiches A4 en 1 seul document
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBulkPrintModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scope Selection */}
            <div className="space-y-3">
              <label className="text-xs font-mono uppercase font-bold text-amber-400 tracking-wider block">
                1. Périmètre des fiches à imprimer
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBulkPrintScope('all')}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                    bulkPrintScope === 'all'
                      ? 'bg-amber-950/40 border-amber-500 text-white shadow-md shadow-amber-950/40'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <span className="font-bold text-sm block text-amber-200">
                    Toute la collection
                  </span>
                  <span className="text-xs text-slate-400 mt-1">
                    {config.fossils.length} spécimen{config.fossils.length > 1 ? 's' : ''} ({config.fossils.length} pages A4)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBulkPrintScope('filtered')}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                    bulkPrintScope === 'filtered'
                      ? 'bg-amber-950/40 border-amber-500 text-white shadow-md shadow-amber-950/40'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <span className="font-bold text-sm block text-amber-200">
                    Sélection filtrée
                  </span>
                  <span className="text-xs text-slate-400 mt-1">
                    {filteredFossils.length} spécimen{filteredFossils.length > 1 ? 's' : ''} ({filteredFossils.length} pages A4)
                  </span>
                </button>
              </div>
            </div>

            {/* Order Selection */}
            <div className="space-y-3">
              <label className="text-xs font-mono uppercase font-bold text-amber-400 tracking-wider block">
                2. Ordre de pagination
              </label>
              <div className="space-y-2">
                {[
                  {
                    id: 'chronological' as const,
                    title: 'Ordre Chronologique',
                    desc: 'Cénozoïque ➔ Mésozoïque ➔ Paléozoïque ➔ Précambrien'
                  },
                  {
                    id: 'reference' as const,
                    title: 'Par Référence d\'Archive',
                    desc: 'Numéro d\'inventaire croissant (ex: P1, P2...)'
                  },
                  {
                    id: 'alphabetical' as const,
                    title: 'Par Ordre Alphabétique',
                    desc: 'De A à Z selon le nom du fossile'
                  }
                ].map((ord) => (
                  <label
                    key={ord.id}
                    onClick={() => setBulkPrintOrder(ord.id)}
                    className={`flex items-start gap-3 p-2.5 rounded-xl border cursor-pointer transition ${
                      bulkPrintOrder === ord.id
                        ? 'bg-slate-800/80 border-amber-500/70 text-white'
                        : 'bg-slate-950/50 border-slate-850 text-slate-400 hover:border-slate-800'
                    }`}
                  >
                    <input
                      type="radio"
                      name="bulkPrintOrder"
                      checked={bulkPrintOrder === ord.id}
                      onChange={() => setBulkPrintOrder(ord.id)}
                      className="mt-1 accent-amber-500 cursor-pointer"
                    />
                    <div className="text-xs">
                      <span className="font-bold block text-slate-200">{ord.title}</span>
                      <span className="text-[11px] text-slate-400">{ord.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Summary & Instructions */}
            <div className="bg-slate-950/80 border border-slate-800 p-3.5 rounded-2xl text-xs space-y-1.5 text-slate-300">
              <div className="flex justify-between font-mono">
                <span className="text-slate-400">Total pages générées :</span>
                <span className="text-amber-400 font-bold">
                  {bulkPrintScope === 'filtered' ? filteredFossils.length : config.fossils.length} page(s) A4
                </span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-slate-400">Disposition :</span>
                <span className="text-slate-200">1 fiche d'authenticité par page</span>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-850">
                💡 <em>Astuce :</em> Dans la fenêtre d'impression, choisissez « <strong>Enregistrer au format PDF</strong> » comme imprimante de destination pour générer le fichier PDF complet en 1 clic.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsBulkPrintModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-mono uppercase tracking-wider text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={() => handleExecuteBulkPrint()}
                className="flex items-center gap-2 bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-slate-950 font-extrabold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider transition shadow-lg shadow-amber-900/40 active:scale-95 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-slate-950" />
                <span>
                  Lancer l'impression ({bulkPrintScope === 'filtered' ? filteredFossils.length : config.fossils.length} pages PDF)
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINT TEMPLATE FOR ADMIN (SINGLE OR BULK) */}
      {fossilsToPrint && fossilsToPrint.length > 0 && (
        <FossilPrintTemplate
          fossils={fossilsToPrint}
          sheets={config.technicalSheets}
        />
      )}
    </div>
  );
}
