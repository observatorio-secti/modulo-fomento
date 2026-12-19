import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  ChartColumn,
  ChevronDown,
  ChevronRight,
  Download,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  MapPin,
  Menu,
  Search,
  Settings,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import { getStatistics } from "./services/bolsas";
import { getErrorMessage } from "./services/http";
import { getProjectsPage } from "./services/projetos";
import { getInstitutionsPage } from "./services/instituicoes";
import { getCities, synchronizeResearcherTerritories } from "./services/territorios";
import FiltersPanel from "./componentes/filtros/FiltersPanel.jsx";
import SummaryExportMenu from "./componentes/exportacao/SummaryExportMenu.jsx";
import { useScholarshipExport } from "./componentes/exportacao/useScholarshipExport";
import IngestionsPanel from "./componentes/ingestoes/IngestionsPanel.jsx";
import EmptyState from "./componentes/ui/EmptyState.jsx";
import PageFooter from "./componentes/ui/PageFooter.jsx";
import DirectoryPage from "./pages/DirectoryPage.jsx";
import GuidedSearchPage from "./pages/GuidedSearchPage.jsx";
import IndicatorsPage from "./pages/IndicatorsPage.jsx";
import PanoramaPage from "./pages/PanoramaPage.jsx";
import TerritoriesPage from "./pages/TerritoriesPage.jsx";
import PeoplePage from "./pages/PeoplePage.jsx";
import InstitutionProfilePage from "./pages/InstitutionProfilePage.jsx";
import { formatNumber } from "./utils/format.js";
import { subtitleFor } from "./core/viewMeta.js";
import { publicAssetUrl } from "./utils/publicAssetUrl.js";
import { defaultScholarshipFilters, emptyScholarshipFilters } from "./core/types/filters";

const navigation = [
  ["panorama", "Panorama", LayoutDashboard],
  ["indicadores", "Indicadores", ChartColumn],
  ["territorios", "Territórios", MapPin],
  ["pessoas", "Bolsistas", Users],
  ["projetos", "Projetos", FolderKanban],
  ["instituicoes", "Instituições", Building2],
  ["maria", "Maria IA", Sparkles],
];
// Filtros sem recorte: alimentam a consulta-base que lista as opções (anos, cidades, áreas…).
const baseFilters = { ...emptyScholarshipFilters };
// Recorte padrão da página: os dois anos mais recentes (2025–2026).
const defaultFilters = defaultScholarshipFilters();
const labelFor = (view) => view === "ingestoes" ? "Ingestões" : navigation.find(([id]) => id === view)?.[1] || "Panorama";
const countActiveFilters = (filters) => Object.values(filters).filter((value) => Array.isArray(value) ? value.length > 0 : Boolean(value)).length;
const directoryViews = ["instituicoes", "projetos"];
const reportViews = ["panorama", "indicadores", "territorios"];

export default function App() {
  const [view, setView] = useState("panorama");
  const [mobileNav, setMobileNav] = useState(false);
  const sidebarRef = useRef(null);
  const menuButtonRef = useRef(null);
  const [adminExpanded, setAdminExpanded] = useState(false);
  const [filters, setFilters] = useState(() => defaultScholarshipFilters());
  const [baseReport, setBaseReport] = useState(null);
  const [report, setReport] = useState(null);
  const [reportState, setReportState] = useState("loading");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [listPage, setListPage] = useState(1);
  const [listData, setListData] = useState(null);
  const [listState, setListState] = useState("loading");
  const [listError, setListError] = useState("");
  const [peopleApiState, setPeopleApiState] = useState("loading");
  const [searchDraft, setSearchDraft] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const { exporting, summaryExporting, exportFormat, setExportFormat, exportError, setExportError, exportResults, exportSummary } = useScholarshipExport(filters, view === "bolsas" ? searchTerm : "");
  const [cities, setCities] = useState([]);
  const [citiesError, setCitiesError] = useState("");
  const [syncingTerritories, setSyncingTerritories] = useState(false);
  const [territorySyncResult, setTerritorySyncResult] = useState("");
  const [selectedInstitution, setSelectedInstitution] = useState(null);
  const [institutionProfileState, setInstitutionProfileState] = useState("loading");
  const [ingestionApiState, setIngestionApiState] = useState("loading");
  const [mariaApiState, setMariaApiState] = useState("loading");

  useEffect(() => {
    setSearchDraft("");
    setSearchTerm("");
    setFilters(defaultScholarshipFilters());
  }, [view]);

  // Menu mobile: ESC fecha, foco fica preso na sidebar e volta ao botão ao fechar.
  useEffect(() => {
    if (!mobileNav) return;
    const previouslyFocused = document.activeElement;
    const sidebar = sidebarRef.current;
    const focusable = () => Array.from(sidebar?.querySelectorAll(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
    ) || []).filter((element) => element.getClientRects().length > 0);
    focusable()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileNav(false);
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusable();
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      const target = menuButtonRef.current || previouslyFocused;
      if (target instanceof HTMLElement) target.focus();
    };
  }, [mobileNav]);

  useEffect(() => {
    const controller = new AbortController();
    getStatistics(baseFilters, controller.signal).then(setBaseReport)
      .catch((cause) => { if (cause.name !== "AbortError") setBaseReport(null); });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (view !== "territorios") return;
    const controller = new AbortController();
    setCitiesError("");
    getCities(controller.signal).then(setCities)
      .catch((cause) => { if (cause.name !== "AbortError") setCitiesError(getErrorMessage(cause)); });
    return () => controller.abort();
  }, [retry, view]);

  useEffect(() => {
    if (!reportViews.includes(view)) return;
    const controller = new AbortController();
    setReportState("loading");
    setError("");
    getStatistics(filters, controller.signal)
      .then((data) => { setReport(data); setReportState("ready"); })
      .catch((cause) => {
        if (cause.name !== "AbortError") {
          setReport(null);
          setError(getErrorMessage(cause));
          setReportState("error");
        }
      });
    return () => controller.abort();
  }, [filters, retry, view]);

  useEffect(() => {
    if (!directoryViews.includes(view)) return;
    const controller = new AbortController();
    setListState("loading");
    setListError("");
    const result = view === "instituicoes"
      ? getInstitutionsPage(listPage, 10, searchTerm, controller.signal)
      : getProjectsPage(listPage, 10, searchTerm, controller.signal);
    result.then((data) => { setListData(data); setListState("ready"); })
      .catch((cause) => {
        if (cause.name !== "AbortError") {
          setListError(getErrorMessage(cause));
          setListState("error");
        }
      });
    return () => controller.abort();
  }, [view, listPage, filters, retry, searchTerm]);

  const choices = useMemo(() => ({
    years: Array.from(new Set([
      ...(baseReport?.por_ano || []).map(({ ano }) => String(ano)),
      defaultFilters.from,
      defaultFilters.to,
    ])).filter(Boolean).sort((a, b) => b.localeCompare(a)),
    modalities: Object.keys(baseReport?.por_modalidade || {}).sort(),
    institutions: (baseReport?.por_instituicao || []).map(({ nome, sigla }) => sigla || nome).filter(Boolean).sort(),
    areas: (baseReport?.por_area || []).map(({ area }) => area).filter(Boolean).sort(),
    largeAreas: (baseReport?.por_grande_area || []).map(({ grande_area }) => grande_area).filter(Boolean).sort(),
    territories: (baseReport?.por_territorio_identidade || []).map(({ territorio_identidade }) => territorio_identidade).filter(Boolean).sort(),
  }), [baseReport]);
  const modalityRows = useMemo(() => Object.entries(report?.por_modalidade || {})
    .map(([label, total]) => ({ label, total })).sort((a, b) => b.total - a.total), [report]);
  const institutionRows = useMemo(() => (report?.por_instituicao || []).map((item) => ({
    label: item.sigla || item.nome,
    detail: item.sigla ? item.nome : "",
    total: item.total,
  })), [report]);
  const totals = report ? {
    total: formatNumber(report.total),
    modalities: formatNumber(modalityRows.length),
    cities: formatNumber(report.por_cidade?.length || 0),
    institutions: formatNumber(report.por_instituicao?.length || 0),
  } : { total: "0", modalities: "0", cities: "0", institutions: "0" };
  // Contadores de filtros: o período padrão (De/Até) aparece à parte dos filtros escolhidos pelo usuário.
  const extraFilterCount = countActiveFilters({ ...filters, from: "", to: "" });
  const activePeriod = filters.from || filters.to ? `${filters.from || "início"}–${filters.to || "atual"}` : "todos os anos";

  const synchronizeTerritories = useCallback(async () => {
    setSyncingTerritories(true);
    setTerritorySyncResult("");
    try {
      const result = await synchronizeResearcherTerritories();
      setTerritorySyncResult(
        `${formatNumber(result.territorios_atualizados)} territórios vinculados; ${formatNumber(result.territorios_removidos)} removidos por não haver correspondência no CSV; ${formatNumber(result.cidades_sem_correspondencia)} cidades fora da base.${result.metricas_atualizadas ? " Indicadores atualizados." : " Atenção: os indicadores não foram atualizados."}`,
      );
      setRetry((value) => value + 1);
    } catch (cause) {
      setTerritorySyncResult(`Falha ao atualizar territórios: ${getErrorMessage(cause)}`);
    } finally { setSyncingTerritories(false); }
  }, []);

  function setFilter(key, value) {
    setListPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function resetFilters() {
    setListPage(1);
    setFilters({ ...emptyScholarshipFilters });
  }

  const currentApiState = view === "instituicao-perfil" ? institutionProfileState
    : view === "ingestoes" ? ingestionApiState
    : view === "maria" ? mariaApiState
    : view === "pessoas" ? peopleApiState
    : directoryViews.includes(view) ? listState : reportState;
  const canExport = view === "bolsas" ? listState === "ready" : reportState === "ready";

  return (
    <div className={`app-shell view-${view} min-h-screen bg-app text-ink font-sans`}>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <aside id="menu-principal" ref={sidebarRef} className={`sidebar ${mobileNav ? "sidebar-open" : ""}`} aria-label="Menu principal">
        <a className="brand licuri-brand" href="#panorama" onClick={() => { setView("panorama"); setMobileNav(false); }}>
          <img className="licuri-brand-image" src={publicAssetUrl("marca/licuri.jpg")} alt="Licuri" />
          <span className="licuri-brand-description">Plataforma de Monitoramento e Inteligência Territorial dos Bolsistas de Pesquisa da Bahia</span>
        </a>
        <div className="side-caption">EXPLORAR</div>
        <nav className="side-nav" aria-label="Navegação principal">
          {navigation.map(([id, label, Icon]) => {
            const active = view === id || (id === "instituicoes" && view === "instituicao-perfil");
            return <button key={id} className={`nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined} onClick={() => { setView(id); setMobileNav(false); }}><span className="nav-icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>{label}</button>;
          })}
          <button
            className={`nav-item admin-nav-toggle ${view === "ingestoes" ? "active" : ""}`}
            aria-expanded={adminExpanded}
            aria-controls="submenu-administracao"
            onClick={() => setAdminExpanded((expanded) => !expanded)}
          >
            <span className="nav-icon"><Settings size={18} strokeWidth={1.8} aria-hidden="true" /></span>Administração
            <span className="nav-chevron" aria-hidden="true">{adminExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
          </button>
          {adminExpanded && (
            <div className="nav-submenu" id="submenu-administracao">
              <button className={`nav-subitem ${view === "ingestoes" ? "active" : ""}`} aria-current={view === "ingestoes" ? "page" : undefined} onClick={() => { setView("ingestoes"); setAdminExpanded(true); setMobileNav(false); }}>
                <span aria-hidden="true"><Upload size={14} /></span>Ingestões
              </button>
            </div>
          )}
        </nav>
        <div className="sidebar-bottom"><div className="gov-stamp"><picture><source srcSet={publicAssetUrl("marca/governo-bahia-secti.webp")} type="image/webp" /><img className="gov-brand-image" src={publicAssetUrl("marca/governo-bahia-secti.png")} alt="Governo do Estado da Bahia — Secretaria de Ciência, Tecnologia e Inovação" /></picture></div><div className="fapesb-stamp"><img className="fapesb-brand-image" src={publicAssetUrl("marca/fapesb.png")} alt="FAPESB — Fundação de Amparo à Pesquisa do Estado da Bahia" /></div><div className="side-footer">Observatório de Bolsistas <span>v1.0</span></div></div>
      </aside>
      <div className={`sidebar-overlay ${mobileNav ? "visible" : ""}`} onClick={() => setMobileNav(false)} aria-hidden="true" />
      <main className="main-area" id="conteudo" tabIndex={-1}>
        <header className="topbar"><button ref={menuButtonRef} type="button" className="mobile-menu" aria-expanded={mobileNav} aria-controls="menu-principal" aria-label={mobileNav ? "Fechar menu" : "Abrir menu"} onClick={() => setMobileNav((open) => !open)}>{mobileNav ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}</button><div className="breadcrumbs"><picture><source srcSet={publicAssetUrl("marca/observatorio-logo.webp")} type="image/webp" /><img className="breadcrumbs-logo" src={publicAssetUrl("marca/observatorio-logo.png")} alt="" aria-hidden="true" /></picture>
  <a className="breadcrumb-item" href="https://observatoriocti.secti.ba.gov.br">Observatório</a>
  <span className="breadcrumb-sep" aria-hidden="true">/</span>
  <span className="breadcrumb-item breadcrumb-current">{view === "instituicao-perfil" ? "Instituições" : labelFor(view)}</span>
</div><div className="topbar-right"><span className={`source-status ${currentApiState === "ready" ? "is-live" : ""}`}><i />{currentApiState === "ready" ? "API conectada" : currentApiState === "loading" ? "Consultando API" : "API indisponível"}</span><button className="avatar" aria-label="Perfil">OB</button></div></header>
        <div className="page-content">
        <div className="page-heading"><div><div className="eyebrow">CIÊNCIA, PESSOAS E TERRITÓRIOS</div><h1>{view === "instituicao-perfil" ? selectedInstitution?.nome || "Perfil da instituição" : view === "maria" ? "Assistente Maria" : view === "panorama" ? "Panorama de bolsistas" : labelFor(view)}</h1><p>{view === "instituicao-perfil" ? [selectedInstitution?.sigla, selectedInstitution?.cep].filter(Boolean).join(" · ") || "Dados específicos de fomento" : subtitleFor(view)}</p></div>{view !== "ingestoes" && !["maria", "pessoas", "projetos", "instituicoes", "instituicao-perfil"].includes(view) && <div className="heading-actions"><label className="export-format"><span>Formato</span><select value={exportFormat} onChange={(event) => setExportFormat(event.target.value)} aria-label="Formato da exportação"><option value="csv">CSV</option><option value="xlsx">Excel (.xlsx)</option><option value="json">JSON</option></select></label><button className="export-button" disabled={!canExport || exporting} aria-busy={exporting} onClick={exportResults}>{exporting ? <><span className="export-spinner" aria-hidden="true" />Preparando…</> : <><span aria-hidden="true"><Download size={16} /></span> Exportar registros</>}</button><SummaryExportMenu disabled={!canExport} loading={summaryExporting} format={exportFormat} onExport={exportSummary} /></div>}</div>
          {(directoryViews.includes(view) && view !== "pessoas") && <form className="search-toolbar" onSubmit={(event) => { event.preventDefault(); setListPage(1); setSearchTerm(searchDraft.trim()); }}>
          <span aria-hidden="true"><Search size={16} /></span><input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder={view === "projetos" ? 'Buscar título, resumo ou área… (AND, OR, NOT)' : view === "instituicoes" ? "Buscar instituição por nome ou sigla…" : "Buscar por nome, cidade ou Lattes…"} aria-label="Buscar registros" />
            <button type="submit">Buscar</button>{(searchTerm || searchDraft) && <button type="button" className="search-clear" onClick={() => { setSearchDraft(""); setSearchTerm(""); setListPage(1); }}>Limpar</button>}
          </form>}
          {reportViews.includes(view) && report && <div className="record-scope"><i aria-hidden="true" /><span>Recorte atual · <b>{totals.total}</b> registros</span><span className="record-scope-meta">{extraFilterCount === 0 ? `período ${activePeriod}` : `${extraFilterCount} ${extraFilterCount === 1 ? "filtro ativo" : "filtros ativos"} · ${activePeriod}`}</span></div>}
          {reportViews.includes(view) && <FiltersPanel key={view} filters={filters} choices={{ ...choices, cityRows: baseReport?.por_cidade || [] }} onChange={setFilter} onReset={resetFilters} />}
          {reportState === "error" && reportViews.includes(view) && <div className="api-error" role="alert"><span>{error}</span><button onClick={() => setRetry((value) => value + 1)}>Tentar novamente</button></div>}
          {exportError && <div className="api-error" role="alert"><span>Não foi possível exportar: {exportError}</span><button onClick={() => setExportError("")}>Fechar</button></div>}
          {view === "ingestoes" ? <IngestionsPanel onApiStateChange={setIngestionApiState} />
            : view === "instituicao-perfil" ? selectedInstitution ? <><InstitutionProfilePage institution={selectedInstitution} onBack={() => setView("instituicoes")} onApiStateChange={setInstitutionProfileState} /><PageFooter /></> : <section className="panel"><EmptyState message="Selecione uma instituição na lista para abrir seu perfil." /></section>
              : view === "pessoas" ? <PeoplePage onApiStateChange={setPeopleApiState} onSelectPerson={(person) => { /* futuro: abrir perfil */ }} />
              : directoryViews.includes(view) ? <><DirectoryPage view={view} data={listData} state={listState} error={listError} onRetry={() => setRetry((value) => value + 1)} onPageChange={setListPage} onSelectInstitution={(institution) => { setSelectedInstitution(institution); setView("instituicao-perfil"); }} /><PageFooter /></>
              : view === "maria" ? <GuidedSearchPage onApiStateChange={setMariaApiState} />
                : reportState === "loading" ? <section className="panel"><EmptyState message="Consultando os dados da API…" /></section>
                  : reportState === "error" ? null : <>
                    {view === "panorama" && <PanoramaPage report={report} totals={totals} modalityRows={modalityRows} institutionRows={institutionRows} filters={filters} onNavigate={setView} />}
                    {view === "indicadores" && <IndicatorsPage report={report} />}
                    {view === "territorios" && <TerritoriesPage report={report} cities={cities} citiesError={citiesError} onRetry={() => setRetry((value) => value + 1)} onSynchronize={synchronizeTerritories} syncing={syncingTerritories} syncResult={territorySyncResult} />}
                    <PageFooter />
                  </>}
        </div>
      </main>
    </div>
  );
}
