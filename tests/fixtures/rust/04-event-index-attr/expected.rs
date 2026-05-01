use anchor_lang::prelude::*;

#[event]
pub struct TransferEvent {

    pub from: Pubkey,

    pub to: Pubkey,
    pub amount: u64,
}
