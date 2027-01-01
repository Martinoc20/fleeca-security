-- Identidad técnica usada por Fleeca Lab tras retirar las cuentas individuales.
-- No permite iniciar sesión: solo satisface las relaciones internas de auditoría y autoría.
INSERT INTO "user" (id,name,email,email_verified,username,display_username,account_status,is_super_admin,created_at,updated_at)
VALUES ('fleeca-lab-system','Fleeca Lab','fleeca-lab@internal.invalid',true,'fleeca-lab','Fleeca Lab','aprobada',true,now(),now())
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,account_status='aprobada',is_super_admin=true,updated_at=now();
