-- Relu à chaque démarrage du service : ne crée que ce qui manque.
create table if not exists suggestions (
  id integer generated always as identity primary key,
  numero text not null unique,
  genre text not null check (genre in ('ameliorer', 'creer')),
  outil text not null default '',
  titre text not null check (char_length(titre) between 5 and 80),
  texte text not null check (char_length(texte) between 20 and 1500),
  publier boolean not null,
  anonyme boolean not null,
  nom text not null default '' check (char_length(nom) <= 60),
  service text not null default '' check (char_length(service) <= 60),
  jour date not null default current_date,
  etat text not null default 'relire' check (etat in ('relire', 'vote', 'retenue', 'encours', 'livree', 'refusee', 'privee', 'masquee')),
  reponse text not null default '' check (char_length(reponse) <= 600),
  modifiee boolean not null default false,
  -- Anonyme veut dire anonyme : la base elle-même refuse un nom.
  constraint anonyme_sans_nom check (not anonyme or (nom = '' and service = ''))
);
create table if not exists votes (
  suggestion integer not null references suggestions on delete cascade,
  votant uuid not null,
  sens smallint not null check (sens in (1, -1)),
  primary key (suggestion, votant)
);
create table if not exists ouvertures (jour date not null default current_date, outil text not null, n integer not null default 1, primary key (jour, outil));
-- Documents préparés : un nombre par jour et par outil. Ni nom de fichier, ni auteur.
create table if not exists documents (jour date not null default current_date, outil text not null, n integer not null default 1, primary key (jour, outil));
create table if not exists codes (demande uuid primary key, mail text not null, empreinte text not null, expire timestamptz not null, essais smallint not null default 0);
create table if not exists sessions (empreinte text primary key, mail text not null, expire timestamptz not null);
