from datetime import date
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from src.core.database import get_db
from src.core.enums import BolsaStatus, PesquisadorStatus
from src.main import app
from src.models import Bolsa, Pesquisador, TerritorioIdentidade


@pytest.fixture
def client():
    # Banco efêmero próprio: não usa a conexão configurada nem migrations.
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    with engine.begin() as connection:
        for statement in (
            "CREATE TABLE territorios_identidade (id TEXT, nome TEXT, nome_normalizado TEXT)",
            "CREATE TABLE pesquisadores (id TEXT PRIMARY KEY, nome TEXT, lattes TEXT, imagem TEXT, cidade TEXT, territorio_identidade_id TEXT, status TEXT)",
            "CREATE TABLE bolsas (id TEXT PRIMARY KEY, pesquisador_id TEXT, projeto_id TEXT, instituicao_id TEXT, modalidade TEXT, nome_curso TEXT, quando_iniciou DATE, quando_terminou DATE, data_saida_pesquisador DATE, cep_referencia TEXT, ingestao_id TEXT, linha_origem INTEGER, is_conflict BOOLEAN, status TEXT)",
        ):
            connection.exec_driver_sql(statement)
    with Session(engine) as db:
        db.add(TerritorioIdentidade(id=UUID(int=100), nome="Recôncavo", nome_normalizado="reconcavo"))
        db.add(TerritorioIdentidade(id=UUID(int=101), nome="Litoral Norte", nome_normalizado="litoral norte"))
        db.add(Pesquisador(id=UUID(int=1), nome="Pessoa 1", cidade="Salvador",
                           territorio_identidade_id=UUID(int=100), status=PesquisadorStatus.APROVADO))
        db.add(Pesquisador(id=UUID(int=2), nome="Pessoa 2", cidade="Feira de Santana",
                           status=PesquisadorStatus.APROVADO))
        db.add(Pesquisador(id=UUID(int=3), nome="Pessoa 3", cidade="Salvador",
                           territorio_identidade_id=UUID(int=101), status=PesquisadorStatus.PENDENTE))
        db.add(Bolsa(id=UUID(int=10), pesquisador_id=UUID(int=1), modalidade="IC",
                     quando_iniciou=date(2025, 3, 1), cep_referencia="40000-000",
                     status=BolsaStatus.REGULAR))
        db.commit()

    def override_db():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()


def names(response):
    return [item["nome"] for item in response.json()["items"]]


def test_sem_filtros_lista_todos(client):
    response = client.get("/api/v1/pesquisadores/")
    assert response.status_code == 200
    assert response.json()["total"] == 3


def test_filtra_por_territorio(client):
    response = client.get("/api/v1/pesquisadores/", params={"territorio_identidade": "Recôncavo"})
    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert names(response) == ["Pessoa 1"]


def test_filtra_por_cidade_sem_diferenciar_maiusculas(client):
    response = client.get("/api/v1/pesquisadores/", params={"cidade": "salvador"})
    assert response.status_code == 200
    assert response.json()["total"] == 2
    assert set(names(response)) == {"Pessoa 1", "Pessoa 3"}


def test_combina_territorio_e_cidade(client):
    response = client.get("/api/v1/pesquisadores/", params={
        "territorio_identidade": "Recôncavo", "cidade": "Salvador",
    })
    assert response.json()["total"] == 1
    assert names(response) == ["Pessoa 1"]


def test_territorio_inexistente_retorna_vazio(client):
    response = client.get("/api/v1/pesquisadores/", params={"territorio_identidade": "Inexistente"})
    assert response.status_code == 200
    assert response.json()["total"] == 0


def test_cep_da_ultima_bolsa_vem_na_listagem(client):
    response = client.get("/api/v1/pesquisadores/", params={"territorio_identidade": "Recôncavo"})
    assert response.json()["items"][0]["cep_referencia"] == "40000-000"
