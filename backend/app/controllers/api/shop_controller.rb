class Api::ShopController < Api::BaseController
  MAX_CODE = 64

  before_action :require_authentication
  before_action(only: %i[purchase code conversion]) { require_switch("shop") }

  rescue_from Economy::Ledger::InsufficientBalance do
    render_error(:unprocessable_content, "DP insuficiente para esta compra.")
  end

  rescue_from Shop::Purchase::Unavailable, Shop::Converter::Invalid do |error|
    render_error(:unprocessable_content, error.message)
  end

  def show
    seen = current_user.seen_pack_ids.to_set
    progress = Collections::Progress.new(current_user).packs.index_by { |item| item[:id] }
    ultra = ultra_left
    packs = shelf.map do |pack, state|
      counts = progress.fetch(pack.id)
      pack.slice(:id, :name, :price, :cards_per_pack)
          .merge(state, new: state[:available] && !seen.include?(pack.id), card_count: counts[:cards], missing: counts[:cards] - counts[:owned],
                        ultra_left: ultra[pack.id])
    end
    render json: { data: { balance: Economy::Ledger.balance(current_user), level: current_user.level, packs: } }
  end

  def seen
    available = shelf.filter_map { |pack, state| pack.id if state[:available] }
    current_user.update!(seen_pack_ids: current_user.seen_pack_ids | available)
    head :no_content
  end

  def purchase
    count = integer_param(params[:count])
    key = params[:key].to_s
    unless Shop::Purchase::COUNTS.include?(count) && key.match?(/\A[\w-]{8,64}\z/)
      return render_error(:unprocessable_content, "Compre 1 ou 10 pacotes.")
    end

    openings = Shop::Purchase.new(current_user, Pack.find(params.expect(:pack_id)), count:, key:).call
    render json: { data: { balance: Economy::Ledger.balance(current_user), openings: openings.map(&:cards) } }, status: :created
  end

  def code
    packs = Shop::Code.redeem(current_user, params[:code].to_s.first(MAX_CODE))
    return render_error(:unprocessable_content, "Esse código não libera nada.") if packs.empty?

    render json: { data: { packs: } }, status: :created
  end

  def converter
    cards = Shop::Converter.stock(current_user)
    render json: { data: { min: Shop::Converter::RANGE.min, max: Shop::Converter::RANGE.max, cards: } }
  end

  def converter_group
    group = ConverterGroup.find_by!(amount: params.expect(:amount).to_i)
    render json: { data: { amount: group.amount, cards: group.cards.order(:id).ids } }
  end

  def conversion
    key = params[:key].to_s
    return render_error(:unprocessable_content, "Pedido inválido.") unless key.match?(/\A[\w-]{8,64}\z/)

    rows = params.permit(:key, cards: %i[id quantity]).fetch(:cards, nil)
    cards = Array(rows).each_with_object(Hash.new(0)) { |row, sum| sum[row[:id].to_i] += row[:quantity].to_i }
    conversion = Shop::Converter.new(current_user, cards, key:).call
    render json: { data: { card_id: conversion.card_id, amount: conversion.amount, new: conversion.new_card } }, status: :created
  end

  private

  def ultra_left
    with_ultra = PackCard.where(rarity: Shop::Pity::ULTRA).distinct.pluck(:pack_id)
    streaks = Shop::Pity.streaks(current_user, with_ultra)
    with_ultra.to_h { |pack_id| [ pack_id, Shop::Pity.left(streaks.fetch(pack_id, 0)) ] }
  end

  def shelf
    availability = Shop::Availability.for(current_user)
    Pack.order(:position).map { |pack| [ pack, availability.call(pack.availability) ] }
  end
end
