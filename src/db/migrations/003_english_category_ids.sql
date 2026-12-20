-- Category identifiers are stable English slugs (the UI translates their labels)
UPDATE expenses SET category = CASE category
  WHEN 'comida' THEN 'food' WHEN 'supermercado' THEN 'groceries' WHEN 'transporte' THEN 'transport' WHEN 'alojamiento' THEN 'lodging'
  WHEN 'ocio' THEN 'leisure' WHEN 'casa' THEN 'home' WHEN 'salud' THEN 'health' WHEN 'compras' THEN 'shopping' WHEN 'viajes' THEN 'travel'
  WHEN 'otros' THEN 'other' ELSE category END;
