use anchor_lang::prelude::*;

#[event]
#[derive(EventData, AnchorSerialize, AnchorDeserialize, Clone)]
pub struct MyEvent {
    #[event_index]
    pub value: u64,
    pub owner: Pubkey,
}

#[derive(EventData)]
pub struct AnotherEvent {
    #[event_index]
    pub amount: u64,
}
