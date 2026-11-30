CREATE TABLE IF NOT EXISTS sale_item_snapshots(sale_item TEXT PRIMARY KEY REFERENCES sale_items(id),data TEXT NOT NULL);
INSERT OR IGNORE INTO sale_item_snapshots(sale_item,data)
SELECT si.id,json_object('name',p.name,'sku',v.sku,'color',v.color,'size',v.size)
FROM sale_items si JOIN variants v ON v.id=si.variant JOIN products p ON p.id=v.product;
PRAGMA user_version=2;
