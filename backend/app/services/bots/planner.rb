module Bots
  class Planner < Player
    SECONDS_PER_TURN = 3
    MAX_PLANS = 4
    RUNS = { 1 => 5, 2 => 12, 3 => 40 }.freeze

    def initialize(session:, **options)
      super(**options)
      @rehearsal = Rehearsal.new(session:, runs: RUNS.fetch(options[:skill]), **options.slice(:team, :random, :codes))
    end

    def choose(view)
      new_turn(view[:turn])
      (planned_choice(view) if view[:turn_team] == @team) || super
    end

    private

    def new_turn(turn)
      return if turn == @turn

      super
      @steps = []
      @plans = 0
      @deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + SECONDS_PER_TURN
    end

    def planned_choice(view)
      prompt = view[:prompt]
      choice = next_step(prompt)
      return choice if choice || !Move.command?(prompt) || @plans >= MAX_PLANS

      @plans += 1
      @steps = rehearse(view)
      next_step(prompt)
    end

    def next_step(prompt)
      question = Rehearsal.question(prompt, @team)
      @steps.each_with_index do |step, index|
        choice = (step.move ? step.move.in(prompt) : step.choice) if step.question == question
        next unless choice

        @steps = @steps.drop(index + 1)
        return choice
      end
      nil
    end

    def rehearse(view)
      @rehearsal.best_steps(@steps, deadline: @deadline, turn: view[:turn], phase: view[:phase])
    rescue StandardError => error
      Rails.logger.error("O ensaio do computador falhou: #{error.class}: #{error.message}")
      []
    end
  end
end
