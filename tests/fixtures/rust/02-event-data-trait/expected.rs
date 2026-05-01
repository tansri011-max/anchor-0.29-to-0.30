use anchor_lang::prelude::*;

#[event]
#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct MyEvent {
    pub value: u64,
    pub owner: Pubkey,
}


pub struct AnotherEvent {
    pub amount: u64,
}
