import React, { useState } from 'react';
import { Fossil, ImageSettings } from '../types';
import { playDinoSound } from '../utils/data/audio';
import { Save, Trash2, Globe, Calendar, Clock, HelpCircle, Edit3, Image, Info, FileText, Award, Printer, Ruler, Scale, BookOpen, Utensils } from 'lucide-react';
import ImageAdjuster from '../utils/data/ImageAdjuster';
import InteractiveMap from './InteractiveMap';
import GeologicTimelineView from './GeologicTimelineView';
import FossilPrintTemplate from './lib/FossilPrintTemplate';
import { DietSelector } from './DietIcons';
import { formatPeriodYears, formatPeriodDescription } from './geologicPeriods';
import { MR_DNA_SRC } from '../utils/mrDnaAsset';
import {
  getGeographicProvenance,
  getRawProvenanceLocation,
  getRawDiscoveryDate,
  isExplicitlyUnknownProvenance,
  UNKNOWN_PROVENANCE_LABEL,
  UNKNOWN_DISCOVERY_DATE_LABEL,
} from '../utils/provenanceUtils';

interface FossilDetailFormProps {
  fossil: Fossil;
  onSave: (updated: Fossil) => void;
  onDelete?: () => void;
  onCancel: () => void;
}

const emptyImage = (): ImageSettings => ({ url: '', scale: 1, posX: 0, posY: 0 });

export default function FossilDetailForm({ fossil, onSave, onDelete, onCancel }: FossilDetailFormProps) {
  const [edited, setEdited] = useState<Fossil>({
    ...fossil,
    image: fossil.image || emptyImage(),
    thumbnailImage: fossil.image ? { ...fossil.image } : emptyImage(),
    dimensions: fossil.dimensions || '',
    tailleEspece: fossil.tailleEspece || '',
    poidsEspece: fossil.poidsEspece || '',
    lifespanYears: fossil.lifespanYears || '',
    lifespanDescription: fossil.lifespanDescription || '',
    descImages: fossil.descImages || [],
    dietText: fossil.dietText || '',
    dietImages: [],
    dietTypes: fossil.dietTypes || [],
    leFossileImage: fossil.leFossileImage || emptyImage(),
    saviezVousImage: fossil.saviezVousImage || emptyImage(),
    provenanceCoords: fossil.provenanceCoords || { lat: 40, lng: 50 },
    provenanceName: fossil.provenanceName || '',
    provenanceVille: fossil.provenanceVille || '',
    provenancePays: fossil.provenancePays || '',
    provenanceFormation: fossil.provenanceFormation || '',
    provenanceDate: getRawProvenanceLocation(fossil),
    dateDecouverte: getRawDiscoveryDate(fossil),
    periodeDatation: fossil.periodeDatation || '',
    dateLieuAchat: fossil.dateLieuAchat || '',
    prixAchat: fossil.prixAchat || '',
    certificatImage: fossil.certificatImage || emptyImage()
  });

  const [activeImageTab, setActiveImageTab] = useState<string>('main');

  const handleFieldChange = (key: keyof Fossil, value: any) => {
    setEdited(prev => ({ ...prev, [key]: value }));
  };

  const handleImageChange = (field: 'image' | 'leFossileImage', updated: ImageSettings) => {
    if (field === 'image') {
      setEdited(prev => ({ ...prev, image: updated, thumbnailImage: { ...updated } }));
    } else {
      setEdited(prev => ({ ...prev, [field]: updated }));
    }
  };

  // Up to 6 horizontal images management
  const handleDescImageChange = (index: number, updated: ImageSettings) => {
    const list = [...edited.descImages];
    list[index] = updated;
    setEdited(prev => ({ ...prev, descImages: list }));
  };

  const handleAddDescImageSlot = () => {
    playDinoSound();
    if (edited.descImages.length < 6) {
      setEdited(prev => ({
        ...prev,
        descImages: [...prev.descImages, emptyImage()]
      }));
    }
  };

  const handleRemoveDescImageSlot = (idx: number) => {
    playDinoSound();
    setEdited(prev => ({
      ...prev,
      descImages: prev.descImages.filter((_, i) => i !== idx)
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playDinoSound();
    const cleanedDescImages = (edited.descImages || []).filter(
      img => img && typeof img.url === 'string' && img.url.trim().length > 0
    );
    onSave({
      ...edited,
      descImages: cleanedDescImages,
      dietImages: [],
      dietTypes: edited.dietTypes || [],
      thumbnailImage: edited.image ? { ...edited.image } : emptyImage(),
      saviezVousImage: emptyImage()
    });
  };

  return (
    <form onSubmit={handleSubmit} className="bg-slate-900/90 border border-yellow-700/40 rounded-2xl p-6 shadow-2xl space-y-6 text-slate-100 max-w-4xl mx-auto relative">
      {/* Printable Sheet Template for Admin */}
      <FossilPrintTemplate fossil={edited} />

      <div className="flex justify-between items-center border-b border-slate-800 pb-3">
        <h3 className="text-xl font-serif text-white font-bold tracking-tight uppercase text-left">
          Fiche de Création / Modification de Fossile
        </h3>
        <div className="flex items-center gap-2">
          {edited.title && (
            <button
              type="button"
              onClick={() => {
                playDinoSound();
                window.print();
              }}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-yellow-600/50 text-slate-200 text-xs px-3 py-1.5 rounded-lg transition font-mono cursor-pointer"
              title="Imprimer cette fiche de spécimen"
            >
              <Printer className="w-3.5 h-3.5 text-yellow-500" />
              <span>Imprimer la fiche</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="text-red-400 hover:text-red-300 hover:bg-red-950/30 p-2 rounded-full transition-all cursor-pointer"
              title="Supprimer ce fossile"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* TITRE EN GRAND */}
      <div className="space-y-1">
        <label className="block text-xs font-mono uppercase tracking-wider text-yellow-500 text-center">Titre du fossile (En Grand)</label>
        <input
          type="text"
          required
          className="w-full bg-slate-950 border border-slate-800 text-slate-100 font-serif text-2xl text-center rounded-xl p-3 focus:outline-none focus:border-yellow-600/50 uppercase tracking-widest placeholder-slate-700"
          placeholder="Ex: AMMONITE DACTYLIOCERAS"
          value={edited.title}
          onChange={(e) => handleFieldChange('title', e.target.value)}
        />
      </div>

      {/* ZONE D'AJOUT D'IMAGE PRINCIPALE */}
      <div className="space-y-6 border-t border-slate-800/40 pt-4">
        <ImageAdjuster
          label="Photo principale du fossile (affichée en vignette dans la galerie et dans la fiche - zone transparente PNG idéale)"
          settings={edited.image}
          onChange={(val) => handleImageChange('image', val)}
        />
      </div>

      {/* CADRE PETIT POUR AJOUTER REFERENCE */}
      <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-4 space-y-2">
        <label className="block text-xs font-mono uppercase tracking-wider text-yellow-500/80">Référence de Collection unique</label>
        <input
          type="text"
          className="w-full bg-slate-900 border border-slate-700 text-slate-100 font-mono text-center rounded px-3 py-1.5 focus:outline-none focus:border-yellow-600/50"
          placeholder="Ex: FOS-2026-042"
          value={edited.reference}
          onChange={(e) => handleFieldChange('reference', e.target.value)}
        />
      </div>

      {/* RUBRIQUE DESCRIPTION SCIENTIFIQUE DE L'ESPÈCE (INCLUT L'ALIMENTATION EN SOUS-SECTION) */}
      <div className="border border-slate-850 p-4 rounded-xl space-y-4 bg-slate-950/20">
        <div className="flex items-center justify-center gap-2 border-b border-slate-800 pb-2 text-center">
          <BookOpen className="w-4 h-4 text-yellow-500" />
          <h4 className="text-sm font-semibold tracking-wide uppercase font-serif">Rubrique: Description Scientifique de l'Espèce</h4>
        </div>

        {/* 1. TEXTE DE DESCRIPTION SCIENTIFIQUE (AU-DESSUS DE LA TAILLE) */}
        <div className="space-y-1">
          <label className="block text-xs text-yellow-400 font-mono font-medium">Texte de Description Anatomique & Morphologique</label>
          <textarea
            rows={3}
            className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
            placeholder="Introduction historique, contexte scientifique, caractéristiques générales de l'échantillon..."
            value={edited.description}
            onChange={(e) => handleFieldChange('description', e.target.value)}
          />
        </div>

        {/* 2. CASES TAILLE ET POIDS DE L'ESPÈCE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900/50 p-3 rounded-lg border border-slate-850">
          <div className="space-y-1">
            <label className="text-xs text-yellow-400 font-mono font-medium flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
              <span>Taille de l'espèce (organisme vivant)</span>
            </label>
            <input
              type="text"
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 px-3 py-2 text-xs rounded focus:outline-none focus:border-yellow-600/50 font-mono placeholder:text-slate-500"
              placeholder="Ex : Longueur : ~1,80 m, Hauteur : 45 cm..."
              value={edited.tailleEspece || ''}
              onChange={(e) => handleFieldChange('tailleEspece', e.target.value)}
            />
            <p className="text-[10.5px] text-slate-400 font-sans">
              Taille ou envergure estimée de l'animal ou végétal.
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-amber-400 font-mono font-medium flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Poids de l'espèce (organisme vivant)</span>
            </label>
            <input
              type="text"
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 px-3 py-2 text-xs rounded focus:outline-none focus:border-yellow-600/50 font-mono placeholder:text-slate-500"
              placeholder="Ex : ~45 kg, 2 à 4 tonnes, 500 g..."
              value={edited.poidsEspece || ''}
              onChange={(e) => handleFieldChange('poidsEspece', e.target.value)}
            />
            <p className="text-[10.5px] text-slate-400 font-sans">
              Poids / masse corporelle estimée de l'organisme vivant.
            </p>
          </div>
        </div>

        {/* 6 HORIZONTAL IMAGES */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-xs text-slate-400 font-medium">Ligne de Photos Complémentaires de Description (Max 6)</span>
            {edited.descImages.length < 6 && (
              <button
                type="button"
                onClick={handleAddDescImageSlot}
                className="text-[10px] bg-yellow-950/40 border border-yellow-700/30 hover:bg-yellow-900/60 text-yellow-500 rounded px-2.5 py-1 transition-colors"
              >
                + Ajouter une Photo
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2 items-start py-2">
            {edited.descImages.map((imgUrl, i) => (
              <div key={i} className="flex-none w-56 bg-slate-900/80 p-2 border border-slate-800 rounded-lg space-y-1.5 relative">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-500 font-mono">Photo complémentaire #{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDescImageSlot(i)}
                    className="text-[10px] text-red-400 hover:text-red-300 transition-colors"
                  >
                    Supprimer
                  </button>
                </div>
                <ImageAdjuster
                  label={`Image #${i + 1}`}
                  settings={imgUrl}
                  onChange={(val) => handleDescImageChange(i, val)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* ECHELLE DES TEMPS GEOLOGIQUE POUR DETERMINER LA PERIODE DE VIE DE L'ESPECE */}
        <div className="bg-slate-950 border border-slate-850 rounded-xl p-3 mt-4 space-y-3">
          <div className="flex items-center gap-2 text-yellow-500 text-xs font-mono border-b border-slate-850 pb-2">
            <Calendar className="w-3.5 h-3.5" />
            <span>Sélectionner la Longévité / Période de Vie de l'Espèce</span>
          </div>
          
          <div className="text-[10px] text-slate-400 italic">
            Faites défiler l'échelle horizontale ci-dessous et cliquez sur les périodes pour définir la période géologique de l'espèce (début et fin).
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-[10px] text-slate-400 uppercase font-mono">Période Début :</label>
              <div className="text-yellow-600 font-bold py-1 bg-slate-900/60 border border-slate-800 rounded text-center mt-1">
                {edited.lifespanPeriodStart || 'Non sélectionnée'}
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 uppercase font-mono">Période Fin (Optionnelle) :</label>
              <div className="text-yellow-600 font-bold py-1 bg-slate-900/60 border border-slate-800 rounded text-center mt-1">
                {edited.lifespanPeriodEnd || 'Même période'}
              </div>
            </div>
          </div>

          {/* DÉTAILS DE LA PÉRIODE : ANNÉES ET BRÈVE DESCRIPTION */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="block text-[10px] text-slate-400 uppercase font-mono flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-yellow-500" />
                <span>Les années de la période :</span>
              </label>
              <input
                type="text"
                value={edited.lifespanYears || ''}
                onChange={e => handleFieldChange('lifespanYears', e.target.value)}
                placeholder={formatPeriodYears(edited.lifespanPeriodStart, edited.lifespanPeriodEnd) || "Calcul automatique selon la période"}
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-amber-300 placeholder:text-slate-500 font-mono focus:outline-none focus:border-yellow-500"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[10px] text-slate-400 uppercase font-mono flex items-center gap-1.5">
                <Info className="w-3 h-3 text-yellow-500" />
                <span>Brève description de la période :</span>
              </label>
              <input
                type="text"
                value={edited.lifespanDescription || ''}
                onChange={e => handleFieldChange('lifespanDescription', e.target.value)}
                placeholder={formatPeriodDescription(edited.lifespanPeriodStart, edited.lifespanPeriodEnd) || "Description automatique selon la période"}
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-yellow-500"
              />
            </div>
          </div>

          <GeologicTimelineView
            readOnly={false}
            highlightedStart={edited.lifespanPeriodStart}
            highlightedEnd={edited.lifespanPeriodEnd}
            onSelectRange={(start, end) => {
              setEdited(prev => ({
                ...prev,
                lifespanPeriodStart: start,
                lifespanPeriodEnd: end
              }));
            }}
          />
        </div>

        {/* SOUS-SECTION ALIMENTATION FAISANT PARTIE DE LA DESCRIPTION DE L'ESPÈCE */}
        <div className="border border-slate-850/90 p-4 rounded-xl space-y-3 bg-slate-950/40 mt-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-yellow-500" />
              <h5 className="text-xs font-semibold tracking-wide uppercase font-serif text-white">
                Sous-section : Alimentation de l'Espèce
              </h5>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs text-slate-400">Texte d'Alimentation (Optionnel)</label>
            <textarea
              rows={2}
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
              placeholder="Détails complémentaires sur le régime alimentaire..."
              value={edited.dietText}
              onChange={(e) => handleFieldChange('dietText', e.target.value)}
            />
          </div>

          {/* SÉLECTEUR D'ICÔNES D'ALIMENTATION À COCHER */}
          <div className="pt-1">
            <DietSelector
              selectedDiets={edited.dietTypes || []}
              onChange={(updated) => setEdited(prev => ({ ...prev, dietTypes: updated }))}
            />
          </div>
        </div>
      </div>

      {/* RUBRIQUE: LE FOSSILE */}
      <div className="border border-slate-850 p-4 rounded-xl space-y-4 bg-slate-950/20">
        <div className="flex items-center justify-center gap-2 border-b border-slate-800 pb-2 text-center">
          <Info className="w-4 h-4 text-yellow-500" />
          <h4 className="text-sm font-semibold tracking-wide uppercase font-serif">Rubrique: Le Fossile</h4>
        </div>

        {/* CARACTÉRISTIQUES DU FOSSILE : DIMENSIONS & DATATION */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* LIGNE DIMENSIONS (TAILLE DU FOSSILE) */}
          <div className="space-y-1 bg-slate-900/50 p-3 rounded-lg border border-slate-850">
            <label className="text-xs text-yellow-400 font-mono font-medium flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
              <span>Dimensions du fossile (taille)</span>
            </label>
            <input
              type="text"
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 px-3 py-2 text-xs rounded focus:outline-none focus:border-yellow-600/50 font-mono placeholder:text-slate-500"
              placeholder="Ex : 12,5 cm × 8 cm ou Longueur : 15 cm, Épaisseur : 3 cm..."
              value={edited.dimensions || ''}
              onChange={(e) => handleFieldChange('dimensions', e.target.value)}
            />
            <p className="text-[10.5px] text-slate-400 font-sans">
              Indiquez la taille, envergure ou mesures du spécimen.
            </p>
          </div>

          {/* LIGNE DATATION DU FOSSILE (AJOUTÉE À LA PLACE DE LA PÉRIODE DE VIE DANS CETTE RUBRIQUE) */}
          <div className="space-y-1 bg-slate-900/50 p-3 rounded-lg border border-slate-850">
            <label className="text-xs text-yellow-400 font-mono font-medium flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
              <span>Datation du fossile</span>
            </label>
            <input
              type="text"
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 px-3 py-2 text-xs rounded focus:outline-none focus:border-yellow-600/50 font-mono placeholder:text-slate-500"
              placeholder="Ex : Dévonien moyen (~390 Ma) ou Crétacé supérieur (~70 Ma)..."
              value={edited.periodeDatation || ''}
              onChange={(e) => handleFieldChange('periodeDatation', e.target.value)}
            />
            <p className="text-[10.5px] text-slate-400 font-sans">
              Indiquez l'âge ou la datation géologique précise de ce fossile.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {/* 1. PHOTO DU FOSSILE */}
          <div className="space-y-1">
            <label className="block text-xs text-slate-400 font-mono">1. Photo du fossile</label>
            <ImageAdjuster
              label="Photo descriptive"
              settings={edited.leFossileImage}
              onChange={(val) => handleImageChange('leFossileImage', val)}
            />
          </div>

          {/* 2. DESCRIPTION TECHNIQUE (ENTRE LA PHOTO ET LA CARTE DU MONDE) */}
          <div className="space-y-1">
            <label className="block text-xs text-slate-400 font-mono">2. Description du fossile</label>
            <textarea
              rows={8}
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
              placeholder="Spécifiez la cristallisation, l'état de conservation de la coquille, la nacre, la structure des loges..."
              value={edited.leFossileText}
              onChange={(e) => handleFieldChange('leFossileText', e.target.value)}
            />
          </div>

          {/* 3. PROVENANCE GÉOGRAPHIQUE & CARTE DU MONDE */}
          <div className="space-y-3 md:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <label className="block text-xs text-yellow-400 font-mono font-medium">
                3. Provenance géographique & Carte
              </label>
              <span className="text-[10px] text-slate-500 font-mono italic">
                Champs séparés pour la fiche
              </span>
            </div>

            {/* 3 CHAMPS DISTINCTS : VILLE, PAYS, FORMATION GÉOLOGIQUE */}
            <div className="bg-slate-900/80 border border-slate-800 p-3.5 rounded-xl space-y-2.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-mono text-slate-300">
                  Ville / Localité :
                </label>
                <input
                  type="text"
                  className="w-full bg-slate-950 border border-slate-700 text-slate-100 px-3 py-1.5 text-xs rounded focus:outline-none focus:border-yellow-600/50 font-mono placeholder:text-slate-600"
                  placeholder="Ex : Alnif, Millau, Solnhofen, Erfoud, Kemmerer..."
                  value={edited.provenanceVille || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEdited(prev => {
                      const prevGeo = getGeographicProvenance(prev);
                      const updated = { ...prev, provenanceVille: val };
                      const combined = [updated.provenanceFormation, val, updated.provenancePays].filter(Boolean).join(' - ');
                      const newGeo = getGeographicProvenance({ ...updated, provenanceName: combined || updated.provenanceName });
                      const shouldSyncProv = !prev.provenanceDate?.trim() || prev.provenanceDate.trim() === prevGeo;
                      return {
                        ...updated,
                        provenanceName: combined || updated.provenanceName,
                        provenanceDate: shouldSyncProv ? newGeo : prev.provenanceDate,
                      };
                    });
                  }}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-mono text-slate-300">
                  Pays :
                </label>
                <input
                  type="text"
                  className="w-full bg-slate-950 border border-slate-700 text-slate-100 px-3 py-1.5 text-xs rounded focus:outline-none focus:border-yellow-600/50 font-mono placeholder:text-slate-600"
                  placeholder="Ex : Maroc, France, Allemagne, États-Unis, Liban..."
                  value={edited.provenancePays || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEdited(prev => {
                      const prevGeo = getGeographicProvenance(prev);
                      const updated = { ...prev, provenancePays: val };
                      const combined = [updated.provenanceFormation, updated.provenanceVille, val].filter(Boolean).join(' - ');
                      const newGeo = getGeographicProvenance({ ...updated, provenanceName: combined || updated.provenanceName });
                      const shouldSyncProv = !prev.provenanceDate?.trim() || prev.provenanceDate.trim() === prevGeo;
                      return {
                        ...updated,
                        provenanceName: combined || updated.provenanceName,
                        provenanceDate: shouldSyncProv ? newGeo : prev.provenanceDate,
                      };
                    });
                  }}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-mono text-slate-300">
                  Formation géologique :
                </label>
                <input
                  type="text"
                  className="w-full bg-slate-950 border border-slate-700 text-slate-100 px-3 py-1.5 text-xs rounded focus:outline-none focus:border-yellow-600/50 font-mono placeholder:text-slate-600"
                  placeholder="Ex : Lits des Kem Kem, Calcaires de Solnhofen, Green River..."
                  value={edited.provenanceFormation || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEdited(prev => {
                      const prevGeo = getGeographicProvenance(prev);
                      const updated = { ...prev, provenanceFormation: val };
                      const combined = [val, updated.provenanceVille, updated.provenancePays].filter(Boolean).join(' - ');
                      const newGeo = getGeographicProvenance({ ...updated, provenanceName: combined || updated.provenanceName });
                      const shouldSyncProv = !prev.provenanceDate?.trim() || prev.provenanceDate.trim() === prevGeo;
                      return {
                        ...updated,
                        provenanceName: combined || updated.provenanceName,
                        provenanceDate: shouldSyncProv ? newGeo : prev.provenanceDate,
                      };
                    });
                  }}
                />
              </div>

              <p className="text-[10px] text-slate-400 font-sans italic pt-1 border-t border-slate-800/80">
                * Les champs non remplis n'apparaîtront pas sur les fiches enregistrées.
              </p>
            </div>

            {/* CARTE DU MONDE ULTRA-PRÉCISE */}
            <div className="pt-1">
              <label className="block text-[11px] font-mono text-slate-400 mb-1.5">
                Localisation cartographique précise :
              </label>
              <InteractiveMap
                coords={edited.provenanceCoords}
                locationName={[edited.provenanceFormation, edited.provenanceVille, edited.provenancePays].filter(Boolean).join(' • ') || edited.provenanceName || edited.provenanceDate || "Inconnue"}
                provenanceFormation={edited.provenanceFormation}
                provenanceVille={edited.provenanceVille}
                provenancePays={edited.provenancePays}
                onChange={(coords, locName) => {
                  setEdited(prev => ({
                    ...prev,
                    provenanceCoords: coords,
                    provenanceName: locName
                  }));
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* RUBRIQUE: FICHE TECHNIQUE D'AUTHENTICITÉ ET DE TRAÇABILITÉ */}
      <div className="border border-slate-850 p-4 rounded-xl space-y-4 bg-slate-950/20">
        <div className="flex items-center justify-center gap-2 border-b border-slate-800 pb-2 text-center">
          <FileText className="w-4 h-4 text-emerald-500" />
          <h4 className="text-sm font-semibold tracking-wide uppercase font-serif text-emerald-500">
            Fiche Technique d'Authenticité & Traçabilité (Suivi)
          </h4>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="block text-xs text-slate-400 font-medium">Lieu de provenance</label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isExplicitlyUnknownProvenance(edited.provenanceDate)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        handleFieldChange('provenanceDate', UNKNOWN_PROVENANCE_LABEL);
                      } else {
                        handleFieldChange('provenanceDate', getGeographicProvenance(edited));
                      }
                    }}
                    className="accent-amber-500 rounded cursor-pointer"
                  />
                  <span>{UNKNOWN_PROVENANCE_LABEL}</span>
                </label>
              </div>
              <input
                type="text"
                disabled={isExplicitlyUnknownProvenance(edited.provenanceDate)}
                className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50 disabled:opacity-60 disabled:italic disabled:text-slate-400 disabled:cursor-not-allowed"
                placeholder={getGeographicProvenance(edited) || UNKNOWN_PROVENANCE_LABEL}
                value={isExplicitlyUnknownProvenance(edited.provenanceDate) ? UNKNOWN_PROVENANCE_LABEL : (edited.provenanceDate || '')}
                onChange={(e) => handleFieldChange('provenanceDate', e.target.value)}
              />
              {!isExplicitlyUnknownProvenance(edited.provenanceDate) && (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-slate-500 font-sans italic">
                    Par défaut identique à la provenance géographique.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleFieldChange('provenanceDate', getGeographicProvenance(edited))}
                    className="text-[10px] font-mono text-yellow-500/80 hover:text-yellow-400 underline underline-offset-2 cursor-pointer shrink-0"
                    title="Reprendre la provenance géographique renseignée ci-dessus"
                  >
                    Reprendre la géo.
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-400 font-medium">Date de découverte</label>
              <input
                type="text"
                className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
                placeholder={UNKNOWN_DISCOVERY_DATE_LABEL}
                value={edited.dateDecouverte || ''}
                onChange={(e) => handleFieldChange('dateDecouverte', e.target.value)}
              />
              <p className="text-[10px] text-slate-500 font-sans italic">
                Si non renseignée, affichera « {UNKNOWN_DISCOVERY_DATE_LABEL} ».
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-400 font-medium">Période (Datation) - Par défaut, utilise les périodes ci-dessus</label>
              <input
                type="text"
                className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
                placeholder="Ex: Dévonien moyen (~390 Ma)"
                value={edited.periodeDatation}
                onChange={(e) => handleFieldChange('periodeDatation', e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-400 font-medium">Date & Lieu d'Achat</label>
              <textarea
                rows={2}
                className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
                placeholder="Ex: Acheté le 12/05/2019 à la Galerie d'Erfoud"
                value={edited.dateLieuAchat}
                onChange={(e) => handleFieldChange('dateLieuAchat', e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-400 font-medium">Prix d'Achat (€) - Doit être un nombre ou texte</label>
              <input
                type="text"
                className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
                placeholder="Ex: 1500"
                value={edited.prixAchat}
                onChange={(e) => handleFieldChange('prixAchat', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 bg-slate-950/40 p-3 rounded-lg border border-slate-800/60">
            <div className="flex items-center gap-1.5 text-xs font-mono text-yellow-500 uppercase pb-1 border-b border-slate-850">
              <Award className="w-3.5 h-3.5" />
              <span>Certificat d'Authenticité</span>
            </div>
            
            <ImageAdjuster
              label="Image du Certificat d'Authenticité"
              settings={edited.certificatImage || emptyImage()}
              onChange={(val) => handleFieldChange('certificatImage', val)}
            />
          </div>
        </div>
      </div>

      {/* RUBRIQUE: LE SAVIEZ-VOUS? */}
      <div className="border border-slate-850 p-4 rounded-xl space-y-4 bg-slate-950/20">
        <div className="flex items-center justify-center gap-2.5 border-b border-slate-800 pb-2 text-center">
          <img
            src={MR_DNA_SRC}
            alt="Monsieur ADN"
            className="w-7 h-7 object-contain drop-shadow"
          />
          <HelpCircle className="w-4 h-4 text-yellow-500" />
          <h4 className="text-sm font-semibold tracking-wide uppercase font-serif">Rubrique : Le saviez-vous ?</h4>
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label className="block text-xs text-slate-400">Zone de texte Anecdote ou Fait insolite</label>
            <textarea
              rows={3}
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 p-2.5 text-xs rounded focus:outline-none focus:border-yellow-600/50"
              placeholder="Saviez-vous que certaines ammonites géantes faisaient jusqu'à 2 mètres de diamètre ?..."
              value={edited.saviezVousText}
              onChange={(e) => handleFieldChange('saviezVousText', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* SUBMISSION ACTION BUTTONS */}
      <div className="flex gap-4 justify-end border-t border-slate-800 pt-4">
        <button
          type="button"
          onClick={() => {
            playDinoSound();
            onCancel();
          }}
          className="border border-slate-700 hover:border-slate-500 hover:bg-slate-800 text-slate-300 font-mono text-xs px-5 py-2.5 rounded-lg transition-all"
        >
          Annuler
        </button>
        <button
          type="submit"
          className="bg-blue-600/90 hover:bg-blue-500 border border-blue-400/30 text-white font-bold font-mono text-xs px-6 py-2.5 rounded-lg shadow-lg transition-all flex items-center gap-1.5 uppercase tracking-wider"
        >
          <Save className="w-4 h-4" /> Enregistrer & Publier
        </button>
      </div>
    </form>
  );
}
