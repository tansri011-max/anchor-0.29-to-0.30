use anchor_lang::prelude::*;

#[event]
pub struct TransferEvent {
    #[event_index]
    pub from: Pubkey,
    #[event_index]
    pub to: Pubkey,
    pub amount: u64,
}
