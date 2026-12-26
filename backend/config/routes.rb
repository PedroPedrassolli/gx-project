Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check
  get "up/db" => "health/databases#show", as: :database_health_check
  get "up/engine" => "health/engines#show", as: :engine_health_check

  namespace :api, format: false do
    resources :cards, only: %i[index show] do
      get :details, on: :collection
    end
    resources :packs, only: :index
    resources :banlists, only: :index

    resource :session, only: %i[show create destroy]
    resources :registrations, only: :create
    resource :email_verification, only: %i[create update]
    resource :password, only: %i[create update]
    resource :me, only: :destroy, controller: "me" do
      get :export
      get :profile
      patch :avatar
      get :dp
    end
    resource :collection, only: :show do
      post :seen
    end
    resources :challenges, only: :index
    resource :shop, only: :show, controller: "shop" do
      post :purchases, action: :purchase
      post :codes, action: :code
      post :seen
      get :converter
      get "converter/groups/:amount", action: :converter_group, as: :converter_group
      post :conversions, action: :conversion
    end
    resources :missions, only: :index
    resources :daily_missions, only: :index
    post "realtime/token" => "realtime_tokens#create", as: :realtime_token
    resources :bug_reports, only: :create
    resources :vitals, only: :create
    resources :characters, only: :index do
      get "recipes" => "characters/recipes#index", on: :collection, as: :recipes
      member do
        post :duels, action: :duel
        resource :recipe, only: %i[show create], module: :characters
      end
    end
    resources :starter_decks, only: :create
    resources :matches, only: %i[index show] do
      post :responses, on: :member, action: :respond
      post :surrender, on: :member
      post :emotes, on: :member, action: :emote
      post :settings, on: :member
      get :replay, on: :member
    end
    resources :rooms, only: %i[index show create], param: :code do
      member do
        post :join
        post :leave
        post :ready
        post :hand
        post :first
        post :kick
      end
    end
    namespace :admin do
      resources :users, only: %i[index show] do
        member do
          post :ban
          post :unban
          post :dp
        end
      end
      resources :matches, only: [] do
        post :finish, on: :member
      end
      resources :actions, only: :index
      resources :bug_reports, only: %i[index show update]
      resources :vitals, only: :index
      resources :settings, only: %i[index update destroy], param: :key
      resource :confirmation, only: :create
    end
    resources :decks, only: %i[index show create update destroy] do
      collection do
        post :validate
        post :build
        post :import
      end
      get :export, on: :member, format: true
    end
  end
end
