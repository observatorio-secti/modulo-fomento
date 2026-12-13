import { MapPin, Users, ExternalLink } from "lucide-react";
import ResearcherAvatar from "./ResearcherAvatar.jsx";
import PersonScholarships from "./PersonScholarships.jsx";
import { simccProfileUrl, lattesProfileUrl } from "../../services/simcc";

/** Card de pessoa com a imagem já informada pela API e suas bolsas vinculadas. */
export default function PersonCard({ person, bolsas = [], onClick }) {
  return (
    <article className="person-card" onClick={onClick} tabIndex={0} role="button" onKeyDown={(e) => e.key === "Enter" && onClick?.()}>
      <div className="person-header">
        <div className="person-avatar" aria-hidden="true">
          <ResearcherAvatar
            src={person.imagem}
            name={person.nome}
            className="person-avatar-img"
            fallbackClassName="person-avatar-fallback"
          />
        </div>
        <div className="person-main">
          <h3 className="person-name">{person.nome || "Nome não informado"}</h3>
          <p className="person-lattes">
            {person.lattes && (
              <>
                {lattesProfileUrl(person.lattes) && (
                  <a href={lattesProfileUrl(person.lattes)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}><ExternalLink size={12} aria-hidden="true" /> Lattes</a>
                )}
                {simccProfileUrl(person.id) && (
                  <a href={simccProfileUrl(person.lattes)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ marginLeft: "8px" }}><ExternalLink size={12} aria-hidden="true" /> SIMCC</a>
                )}
              </>
            )}
          </p>
        </div>
      </div>

      <div className="person-details">
        {person.cidade && (
          <div className="person-detail"><MapPin size={14} aria-hidden="true" /> {person.cidade}</div>
        )}
        {person.territorio_identidade?.nome && (
          <div className="person-detail"><MapPin size={14} aria-hidden="true" /> {person.territorio_identidade.nome}</div>
        )}
        {bolsas.length > 0 && (
          <div className="person-detail"><Users size={14} aria-hidden="true" /> {bolsas.length} registro{bolsas.length > 1 ? "s" : ""} de bolsa</div>
        )}
      </div>

      <PersonScholarships bolsas={bolsas} />

    </article>
  );
}
