begin;
do $test$
declare result text;
begin
 result:=txv_isolated_payments_private.store_refund_event_draft('evt_InboxOne','acct_Inbox','re_Inbox','pi_NoReceipt',500,'succeeded','refund.created',100);
 if result is distinct from 'stored' then raise exception 'STORE_FAILED'; end if;
 result:=txv_isolated_payments_private.store_refund_event_draft('evt_InboxOne','acct_Inbox','re_Inbox','pi_NoReceipt',500,'succeeded','refund.created',100);
 if result is distinct from 'duplicate' then raise exception 'REPLAY_FAILED'; end if;
 begin
  perform txv_isolated_payments_private.store_refund_event_draft('evt_InboxOne','acct_Inbox','re_Inbox','pi_NoReceipt',501,'succeeded','refund.created',100);
  raise exception 'CONFLICT_ACCEPTED';
 exception when raise_exception then
  if sqlerrm <> 'REFUND_EVENT_CONFLICT' then raise; end if;
 end;
 result:=txv_isolated_payments_private.store_refund_event_draft('evt_InboxTwo','acct_Inbox','re_Inbox','pi_NoReceipt',500,'pending','refund.updated',99);
 if result is distinct from 'stored' then raise exception 'OUT_OF_ORDER_FAILED'; end if;
 if (select count(*) from txv_isolated_payments_private.refund_inbox where payment_intent_id='pi_NoReceipt')<>2 then raise exception 'INBOX_COUNT_FAILED'; end if;
 if exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts where stripe_payment_intent_id='pi_NoReceipt') then raise exception 'UNEXPECTED_PAYMENT'; end if;
 for result in select unnest(array['anon','authenticated','service_role']) loop
  if has_function_privilege(result,'txv_isolated_payments_private.store_refund_event_draft(text,text,text,text,bigint,text,text,bigint)','EXECUTE') or has_table_privilege(result,'txv_isolated_payments_private.refund_inbox','INSERT') then raise exception 'INBOX_PERMISSION_LEAK'; end if;
 end loop;
end $test$;
rollback;
