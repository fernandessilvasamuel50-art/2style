CREATE TABLE two_style.restock_requests (
 id text PRIMARY KEY, company text NOT NULL REFERENCES two_style.companies(id), variant text NOT NULL REFERENCES two_style.variants(id),
 kind text NOT NULL CHECK(kind IN ('interest','reserve')), qty integer NOT NULL CHECK(qty BETWEEN 1 AND 10),
 name text NOT NULL, phone text NOT NULL, consent boolean NOT NULL, fingerprint text NOT NULL, rate_key text NOT NULL,
 status text NOT NULL CHECK(status IN ('pending','review','confirmed','waiting','available','notified','converted','cancelled')),
 sale text REFERENCES two_style.sales(id), created timestamptz NOT NULL DEFAULT now(), updated timestamptz NOT NULL DEFAULT now(),
 CHECK((phone='' AND NOT consent) OR (phone<>'' AND consent)), CHECK(kind<>'reserve' OR (name<>'' AND phone<>'')),
 CHECK((status='converted')=(sale IS NOT NULL))
);
CREATE INDEX restock_company_created ON two_style.restock_requests(company,created DESC);
CREATE INDEX restock_rate ON two_style.restock_requests(company,rate_key,created DESC);
CREATE INDEX restock_duplicate ON two_style.restock_requests(company,variant,kind,fingerprint,created DESC);
CREATE UNIQUE INDEX restock_sale_once ON two_style.restock_requests(sale) WHERE sale IS NOT NULL;
GRANT SELECT,INSERT,UPDATE ON two_style.restock_requests TO two_style_app;
